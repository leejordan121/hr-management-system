"use server";

import { revalidatePath } from "next/cache";

import { decideApproval } from "@/lib/approval/decide-approval";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { employeeRequestReviewSchema } from "@/lib/validations/employee-request";

export type ActionResult = { error: string } | { success: true };

export async function reviewEmployeeRequest(requestId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = employeeRequestReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const result = await decideApproval("employee_request", requestId, data.status, data.review_notes || null);
  if ("error" in result) return result;

  revalidatePath("/requests/review");
  revalidatePath("/requests");
  revalidatePath("/approvals");
  revalidatePath("/");
  return { success: true };
}
