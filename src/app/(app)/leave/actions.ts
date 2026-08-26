"use server";

import { revalidatePath } from "next/cache";

import { resolveHolidayDatesInRange } from "@/lib/holidays/resolve-holidays";
import { countBusinessDays } from "@/lib/leave/business-days";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { leaveRequestSchema } from "@/lib/validations/leave";

export type ActionResult = { error: string } | { success: true };

const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

type SelfCheck =
  | { ok: true; profile: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>> }
  | { ok: false; error: string };

async function requireSelf(): Promise<SelfCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (!profile.company_id) return { ok: false, error: "No company assigned." };
  return { ok: true, profile };
}

export async function submitLeaveRequest(formData: FormData): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = leaveRequestSchema.safeParse({
    leave_type_id: formData.get("leave_type_id"),
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const [{ data: leaveType }, { data: holidays }] = await Promise.all([
    supabase
      .from("leave_types")
      .select("id, is_active, requires_attachment")
      .eq("id", data.leave_type_id)
      .eq("company_id", profile.company_id)
      .maybeSingle(),
    supabase
      .from("holidays")
      .select("date, is_recurring, branch_id, department_id")
      .eq("company_id", profile.company_id),
  ]);

  if (!leaveType || !leaveType.is_active) {
    return { error: "That leave type isn't available." };
  }

  const holidayDates = resolveHolidayDatesInRange(
    holidays ?? [],
    data.start_date,
    data.end_date,
    profile,
  );
  const daysCount = countBusinessDays(data.start_date, data.end_date, holidayDates);
  if (daysCount <= 0) {
    return { error: "Selected range has no working days." };
  }

  const year = data.start_date.slice(0, 4);
  const [{ data: overlapping }, { data: balance }, { data: yearRequests }] = await Promise.all([
    supabase
      .from("leave_requests")
      .select("id")
      .eq("employee_id", profile.id)
      .in("status", ["pending", "approved"])
      .lte("start_date", data.end_date)
      .gte("end_date", data.start_date)
      .limit(1),
    supabase
      .from("leave_balances")
      .select("allocated_days")
      .eq("employee_id", profile.id)
      .eq("leave_type_id", data.leave_type_id)
      .eq("year", Number(year))
      .maybeSingle(),
    supabase
      .from("leave_requests")
      .select("status, days_count")
      .eq("employee_id", profile.id)
      .eq("leave_type_id", data.leave_type_id)
      .in("status", ["pending", "approved"])
      .gte("start_date", `${year}-01-01`)
      .lte("start_date", `${year}-12-31`),
  ]);

  if (overlapping && overlapping.length > 0) {
    return { error: "This overlaps with a leave request you've already submitted." };
  }

  if (balance) {
    const alreadyCommitted = (yearRequests ?? []).reduce((sum, r) => sum + r.days_count, 0);
    const remaining = balance.allocated_days - alreadyCommitted;
    if (daysCount > remaining) {
      return {
        error: `This would exceed your remaining balance (${remaining} day${remaining === 1 ? "" : "s"} left).`,
      };
    }
  }

  const file = formData.get("attachment");
  const hasFile = file instanceof File && file.size > 0;

  if (leaveType.requires_attachment && !hasFile) {
    return { error: "This leave type requires an attachment." };
  }
  if (hasFile && file.size > MAX_ATTACHMENT_SIZE) {
    return { error: "Attachment must be under 10MB." };
  }

  let attachmentPath: string | null = null;
  if (hasFile) {
    const ext = file.name.split(".").pop() ?? "pdf";
    const path = `${profile.company_id}/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("leave-attachments")
      .upload(path, file);
    if (uploadError) return { error: uploadError.message };
    attachmentPath = path;
  }

  const { error } = await supabase.from("leave_requests").insert({
    company_id: profile.company_id,
    employee_id: profile.id,
    leave_type_id: data.leave_type_id,
    start_date: data.start_date,
    end_date: data.end_date,
    days_count: daysCount,
    reason: data.reason || null,
    attachment_path: attachmentPath,
  });

  if (error) {
    if (attachmentPath) {
      await supabase.storage.from("leave-attachments").remove([attachmentPath]);
    }
    return { error: error.message };
  }

  revalidatePath("/leave");
  revalidatePath("/leave/team");
  revalidatePath("/");
  return { success: true };
}

export async function cancelLeaveRequest(requestId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("leave_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Leave request not found." };
  if (existing.status !== "pending") {
    return { error: "Only a pending request can be cancelled." };
  }

  const { error } = await supabase
    .from("leave_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId);

  if (error) return { error: error.message };

  revalidatePath("/leave");
  revalidatePath("/leave/team");
  return { success: true };
}

export async function getLeaveAttachmentUrl(
  requestId: string,
): Promise<{ error: string } | { url: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { data: request } = await supabase
    .from("leave_requests")
    .select("attachment_path")
    .eq("id", requestId)
    .maybeSingle();

  if (!request?.attachment_path) return { error: "No attachment on this request." };

  const { data: signed, error } = await supabase.storage
    .from("leave-attachments")
    .createSignedUrl(request.attachment_path, 60);

  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
