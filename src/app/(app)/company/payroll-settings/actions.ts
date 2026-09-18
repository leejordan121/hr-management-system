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
  // .select("id") is required here, not cosmetic -- without it PostgREST
  // returns a bare 204 with no error even when RLS's `using` clause
  // excludes the row and zero rows actually changed (found live: an RLS
  // policy mismatch meant HR's save always silently no-op'd while still
  // reporting success). An empty `data` array is the only signal that
  // distinguishes a genuine no-op from a real write.
  const { data, error } = await supabase
    .from("companies")
    .update({ payroll_cutoff_day: parsed.data.cutoff_day })
    .eq("id", check.companyId)
    .select("id");

  if (error) return { error: error.message };
  if (!data || data.length === 0) {
    return { error: "You don't have permission to change this setting." };
  }

  // Only the "new pay run" dialog's period preview reads this beyond the
  // settings page itself, but that dialog lives on /payroll/runs.
  revalidatePath("/company/payroll-settings");
  revalidatePath("/payroll/runs");
  return { success: true };
}
