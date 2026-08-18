"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { leaveReviewSchema } from "@/lib/validations/leave";

export type ActionResult = { error: string } | { success: true };

export async function reviewLeaveRequest(
  requestId: string,
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };
  if (!profile.company_id) return { error: "No company assigned." };

  const parsed = leaveReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: request } = await supabase
    .from("leave_requests")
    .select("id, status, employee_id, profiles!leave_requests_employee_id_fkey(manager_id)")
    .eq("id", requestId)
    .eq("company_id", profile.company_id)
    .maybeSingle<{
      id: string;
      status: string;
      employee_id: string;
      profiles: { manager_id: string | null } | null;
    }>();

  if (!request) return { error: "Leave request not found." };
  if (request.status !== "pending") {
    return { error: "This request has already been reviewed." };
  }

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const isManagerOfRecord = request.profiles?.manager_id === profile.id;
  if (!isAdminOrHr && !isManagerOfRecord) {
    return { error: "You don't have permission to review this request." };
  }

  const { error } = await supabase
    .from("leave_requests")
    .update({
      status: data.status,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
      review_notes: data.review_notes || null,
    })
    .eq("id", requestId);

  if (error) return { error: error.message };

  revalidatePath("/leave/team");
  revalidatePath("/leave");
  revalidatePath("/");
  return { success: true };
}
