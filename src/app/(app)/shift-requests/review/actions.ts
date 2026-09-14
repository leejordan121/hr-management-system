"use server";

import { revalidatePath } from "next/cache";

import { decideApproval } from "@/lib/approval/decide-approval";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { shiftChangeReviewSchema } from "@/lib/validations/shift-assignment";

export type ActionResult = { error: string } | { success: true };

export async function reviewShiftChangeRequest(requestId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = shiftChangeReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const result = await decideApproval("shift_change", requestId, data.status, data.review_notes || null);
  if ("error" in result) return result;

  revalidatePath("/shift-requests/review");
  revalidatePath("/shift-requests");
  revalidatePath("/approvals");
  revalidatePath("/attendance/team");
  revalidatePath("/");
  return { success: true };
}
