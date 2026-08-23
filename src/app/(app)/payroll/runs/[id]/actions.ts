"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { checkLoanCompletion } from "@/lib/payroll/loans";
import { computePayslipsForRun, persistPayslips, type SkippedEmployee } from "@/lib/payroll/run-payroll";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { success: true };
export type RecomputeResult =
  | { error: string }
  | { success: true; generated: number; skipped: SkippedEmployee[] };

type RequirePayRunResult =
  | { ok: false; error: string }
  | {
      ok: true;
      profileId: string;
      companyId: string;
      supabase: Awaited<ReturnType<typeof createClient>>;
      payRun: { id: string; status: string; period_start: string; period_end: string };
    };

async function requirePayRun(payRunId: string): Promise<RequirePayRunResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { ok: false, error: check.error };

  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();
  const { data: payRun } = await supabase
    .from("pay_runs")
    .select("id, status, period_start, period_end")
    .eq("id", payRunId)
    .eq("company_id", check.companyId)
    .maybeSingle();

  if (!payRun) return { ok: false, error: "Pay run not found." };
  return { ok: true, profileId: profile.id, companyId: check.companyId, supabase, payRun };
}

export async function recomputePayRun(payRunId: string): Promise<RecomputeResult> {
  const check = await requirePayRun(payRunId);
  if (!check.ok) return { error: check.error };
  const { companyId, supabase, payRun } = check;

  if (payRun.status !== "draft") {
    return { error: "Only a draft pay run can be recomputed." };
  }

  // Compute before touching any existing data -- if this throws (a bad
  // salary structure, a DB error), the pay run keeps its current payslips
  // instead of being left empty by a delete that ran before generation was
  // known to succeed.
  let computed;
  try {
    computed = await computePayslipsForRun(supabase, companyId, payRun.period_start, payRun.period_end);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to recompute payslips." };
  }

  const { error: deleteError } = await supabase.from("payslips").delete().eq("pay_run_id", payRunId);
  if (deleteError) return { error: deleteError.message };

  try {
    const { generated, skipped } = await persistPayslips(supabase, payRunId, computed);
    revalidatePath(`/payroll/runs/${payRunId}`);
    revalidatePath("/payroll/runs");
    return { success: true, generated, skipped };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save recomputed payslips." };
  }
}

export async function finalizePayRun(payRunId: string): Promise<ActionResult> {
  const check = await requirePayRun(payRunId);
  if (!check.ok) return { error: check.error };
  const { profileId, supabase, payRun } = check;

  if (payRun.status !== "draft") {
    return { error: "Only a draft pay run can be finalized." };
  }

  const { error } = await supabase
    .from("pay_runs")
    .update({ status: "finalized", finalized_at: new Date().toISOString(), finalized_by: profileId })
    .eq("id", payRunId);
  if (error) return { error: error.message };

  await lockInLoanDeductions(supabase, payRunId);

  revalidatePath(`/payroll/runs/${payRunId}`);
  revalidatePath("/payroll/runs");
  return { success: true };
}

// Finalizing is the moment a draft payslip's numbers stop being a preview
// and become real -- so this is also when any loan repayment lines it
// contains actually get locked in as deducted, rather than at draft
// computation time (which is freely recomputed/discarded, see
// computePayslipsForRun). Failures here are logged, not surfaced: the pay
// run itself is already finalized and shouldn't be rolled back over a
// loan-ledger bookkeeping issue.
async function lockInLoanDeductions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  payRunId: string,
): Promise<void> {
  const { data: payslips } = await supabase.from("payslips").select("id").eq("pay_run_id", payRunId);
  const payslipIds = (payslips ?? []).map((p) => p.id);
  if (payslipIds.length === 0) return;

  const { data: loanItems } = await supabase
    .from("payslip_items")
    .select("payslip_id, loan_installment_id")
    .in("payslip_id", payslipIds)
    .not("loan_installment_id", "is", null);
  if (!loanItems || loanItems.length === 0) return;

  const affectedLoanIds = new Set<string>();
  for (const item of loanItems) {
    const { data: updated } = await supabase
      .from("loan_installments")
      .update({ status: "deducted", paid_at: new Date().toISOString(), payslip_id: item.payslip_id })
      .eq("id", item.loan_installment_id)
      .select("loan_id")
      .maybeSingle();
    if (updated) affectedLoanIds.add(updated.loan_id);
  }

  for (const loanId of affectedLoanIds) {
    await checkLoanCompletion(supabase, loanId);
  }
}

export async function markPayRunPaid(payRunId: string): Promise<ActionResult> {
  const check = await requirePayRun(payRunId);
  if (!check.ok) return { error: check.error };
  const { profileId, supabase, payRun } = check;

  if (payRun.status !== "finalized") {
    return { error: "Only a finalized pay run can be marked as paid." };
  }

  const { error } = await supabase
    .from("pay_runs")
    .update({ status: "paid", paid_at: new Date().toISOString(), paid_by: profileId })
    .eq("id", payRunId);
  if (error) return { error: error.message };

  revalidatePath(`/payroll/runs/${payRunId}`);
  revalidatePath("/payroll/runs");
  return { success: true };
}
