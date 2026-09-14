"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { submitShiftChangeRequestSchema } from "@/lib/validations/shift-assignment";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

// RLS (managers_insert_shift_change_requests_for_reports) is the real
// gate on "is this actually your direct report" -- this just gives a
// friendlier error than a raw policy violation for the common cases.
export async function submitShiftChangeRequest(input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = submitShiftChangeRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: targetEmployee } = await supabase
    .from("profiles")
    .select("shift_id")
    .eq("id", data.employee_id)
    .maybeSingle();

  const { error } = await supabase.from("shift_change_requests").insert({
    company_id: profile.company_id,
    employee_id: data.employee_id,
    requested_by: profile.id,
    current_shift_id: targetEmployee?.shift_id ?? null,
    requested_shift_id: data.requested_shift_id,
    effective_date: data.effective_date,
    reason: data.reason || null,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "A pending shift change request already exists for this employee." };
    }
    return { error: error.message };
  }

  revalidatePath("/shift-requests");
  revalidatePath("/shift-requests/review");
  revalidatePath("/approvals");
  revalidatePath("/attendance/team");
  return { success: true };
}

export async function cancelShiftChangeRequest(requestId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("shift_change_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("requested_by", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Request not found." };
  if (existing.status !== "pending") {
    return { error: "Only a pending request can be cancelled." };
  }

  const { error } = await supabase
    .from("shift_change_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId);

  if (error) return { error: error.message };

  revalidatePath("/shift-requests");
  revalidatePath("/shift-requests/review");
  revalidatePath("/approvals");
  return { success: true };
}
