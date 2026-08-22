"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import {
  APPROVAL_CHAIN_PRESET_STEPS,
  CONFIGURABLE_SUBJECT_TYPES,
  type ApprovalSubjectType,
} from "@/lib/types/approval";
import { approvalChainPresetSchema } from "@/lib/validations/approval";

export type ActionResult = { error: string } | { success: true };

export async function updateApprovalChainPreset(
  subjectType: ApprovalSubjectType,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  if (!CONFIGURABLE_SUBJECT_TYPES.includes(subjectType)) {
    return { error: "This chain can't be reconfigured." };
  }

  const parsed = approvalChainPresetSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const steps = APPROVAL_CHAIN_PRESET_STEPS[parsed.data.preset];

  const supabase = await createClient();
  const { data: chain } = await supabase
    .from("approval_chains")
    .select("id")
    .eq("company_id", check.companyId)
    .eq("subject_type", subjectType)
    .maybeSingle();

  if (!chain) return { error: "Chain not found." };

  const { error: deleteError } = await supabase
    .from("approval_chain_steps")
    .delete()
    .eq("chain_id", chain.id);
  if (deleteError) return { error: deleteError.message };

  const { error: insertError } = await supabase.from("approval_chain_steps").insert(
    steps.map((approver_type, index) => ({
      chain_id: chain.id,
      step_order: index + 1,
      approver_type,
    })),
  );
  if (insertError) return { error: insertError.message };

  revalidatePath("/company/approval-chains");
  return { success: true };
}
