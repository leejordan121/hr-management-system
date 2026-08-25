"use server";

import { revalidatePath } from "next/cache";

import { decideApproval } from "@/lib/approval/decide-approval";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { benefitClaimReviewSchema } from "@/lib/validations/benefit";

export type ActionResult = { error: string } | { success: true };

export async function reviewBenefitClaim(claimId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = benefitClaimReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const result = await decideApproval(
    "benefit_claim",
    claimId,
    data.status,
    data.review_notes || null,
  );
  if ("error" in result) return result;

  revalidatePath("/benefits/review");
  revalidatePath("/benefits");
  revalidatePath("/approvals");
  revalidatePath("/company/benefits");
  return { success: true };
}
