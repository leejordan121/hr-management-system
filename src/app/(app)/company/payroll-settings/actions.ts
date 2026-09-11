"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { payrollCutoffDaySchema } from "@/lib/validations/payroll";

export type ActionResult = { error: string } | { success: true };

export async function updatePayrollCutoffDay(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = payrollCutoffDaySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ payroll_cutoff_day: parsed.data.cutoff_day })
    .eq("id", check.companyId);

  if (error) return { error: error.message };

  // Only the "new pay run" dialog's period preview reads this beyond the
  // settings page itself, but that dialog lives on /payroll/runs.
  revalidatePath("/company/payroll-settings");
  revalidatePath("/payroll/runs");
  return { success: true };
}
