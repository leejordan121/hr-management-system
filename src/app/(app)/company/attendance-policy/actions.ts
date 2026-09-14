"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { attendancePolicySchema } from "@/lib/validations/attendance-policy";

export type ActionResult = { error: string } | { success: true };

function numberOrNull(value: number | "" | undefined): number | null {
  return value === "" || value === undefined ? null : value;
}

// One row per (company, shift_id) -- shift_id null is the company-wide
// default. A plain .upsert() can't target the default row's uniqueness
// (a partial unique index on company_id where shift_id is null -- a
// non-partial `unique(company_id, shift_id)` constraint never fires
// between two null shift_ids, since Postgres treats every NULL as
// distinct), so this looks the row up explicitly and updates or inserts.
export async function upsertAttendancePolicy(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = attendancePolicySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;
  const shiftId = data.shift_id || null;

  const supabase = await createClient();
  let existingQuery = supabase
    .from("attendance_policies")
    .select("id")
    .eq("company_id", check.companyId);
  existingQuery = shiftId ? existingQuery.eq("shift_id", shiftId) : existingQuery.is("shift_id", null);
  const { data: existing } = await existingQuery.maybeSingle();

  const row = {
    company_id: check.companyId,
    shift_id: shiftId,
    late_deduction_enabled: data.late_deduction_enabled,
    late_deduction_type: data.late_deduction_enabled ? (data.late_deduction_type ?? null) : null,
    late_deduction_amount: data.late_deduction_enabled ? numberOrNull(data.late_deduction_amount) : null,
    max_daily_deduction: numberOrNull(data.max_daily_deduction),
    max_monthly_deduction: numberOrNull(data.max_monthly_deduction),
    half_day_enabled: data.half_day_enabled,
    half_day_threshold_minutes: data.half_day_enabled ? numberOrNull(data.half_day_threshold_minutes) : null,
    absent_threshold_minutes: numberOrNull(data.absent_threshold_minutes),
    early_checkout_enabled: data.early_checkout_enabled,
    early_checkout_grace_minutes: numberOrNull(data.early_checkout_grace_minutes),
    early_checkout_deduction_enabled: data.early_checkout_deduction_enabled,
    overtime_enabled: data.overtime_enabled,
    overtime_min_minutes: numberOrNull(data.overtime_min_minutes),
    overtime_rate_multiplier: numberOrNull(data.overtime_rate_multiplier),
  };

  const { error } = existing
    ? await supabase.from("attendance_policies").update(row).eq("id", existing.id)
    : await supabase.from("attendance_policies").insert(row);

  if (error) return { error: error.message };

  revalidatePath("/company/attendance-policy");
  return { success: true };
}

export async function deleteAttendancePolicy(id: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("attendance_policies")
    .delete()
    .eq("id", id)
    .eq("company_id", check.companyId);

  if (error) return { error: error.message };

  revalidatePath("/company/attendance-policy");
  return { success: true };
}
