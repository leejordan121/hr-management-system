"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { generatePayslipsForRun, type SkippedEmployee } from "@/lib/payroll/run-payroll";
import { createClient } from "@/lib/supabase/server";
import { payRunPeriodSchema } from "@/lib/validations/payroll";

export type CreatePayRunResult =
  | { error: string }
  | { success: true; payRunId: string; generated: number; skipped: SkippedEmployee[] };

function periodBoundsForMonth(year: number, month: number): { start: string; end: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${year}-${pad(month)}-01`,
    end: `${year}-${pad(month)}-${pad(lastDay)}`,
  };
}

export async function createPayRun(input: unknown): Promise<CreatePayRunResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { companyId } = check;

  const parsed = payRunPeriodSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { start, end } = periodBoundsForMonth(parsed.data.year, parsed.data.month);
  const supabase = await createClient();

  const { data: payRun, error } = await supabase
    .from("pay_runs")
    .insert({ company_id: companyId, period_start: start, period_end: end })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "A pay run for this period already exists." };
    return { error: error.message };
  }

  try {
    const { generated, skipped } = await generatePayslipsForRun(
      supabase,
      companyId,
      payRun.id,
      start,
      end,
    );
    revalidatePath("/payroll/runs");
    return { success: true, payRunId: payRun.id, generated, skipped };
  } catch (err) {
    // Payslip generation failed after the pay run row was created -- remove
    // it rather than leaving an empty, permanently-draft orphan behind.
    await supabase.from("pay_runs").delete().eq("id", payRun.id);
    return { error: err instanceof Error ? err.message : "Failed to generate payslips." };
  }
}
