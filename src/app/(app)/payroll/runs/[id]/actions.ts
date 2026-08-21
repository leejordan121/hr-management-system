"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { generatePayslipsForRun, type SkippedEmployee } from "@/lib/payroll/run-payroll";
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

  const { error: deleteError } = await supabase.from("payslips").delete().eq("pay_run_id", payRunId);
  if (deleteError) return { error: deleteError.message };

  try {
    const { generated, skipped } = await generatePayslipsForRun(
      supabase,
      companyId,
      payRunId,
      payRun.period_start,
      payRun.period_end,
    );
    revalidatePath(`/payroll/runs/${payRunId}`);
    revalidatePath("/payroll/runs");
    return { success: true, generated, skipped };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to recompute payslips." };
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

  revalidatePath(`/payroll/runs/${payRunId}`);
  revalidatePath("/payroll/runs");
  return { success: true };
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
