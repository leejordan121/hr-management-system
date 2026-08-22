"use server";

import { revalidatePath } from "next/cache";

import { decideApproval } from "@/lib/approval/decide-approval";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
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

  const result = await decideApproval(
    "leave_request",
    requestId,
    data.status,
    data.review_notes || null,
  );
  if ("error" in result) return result;

  revalidatePath("/leave/team");
  revalidatePath("/leave");
  revalidatePath("/approvals");
  revalidatePath("/");
  return { success: true };
}
