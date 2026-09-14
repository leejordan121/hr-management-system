export type LateDeductionType = "fixed" | "per_minute" | "percentage_of_daily" | "salary_proportional";

export type AttendancePolicy = {
  id: string;
  company_id: string;
  // null = the company-wide default; a non-null value overrides it for
  // that one shift.
  shift_id: string | null;
  late_deduction_enabled: boolean;
  late_deduction_type: LateDeductionType | null;
  late_deduction_amount: number | null;
  max_daily_deduction: number | null;
  max_monthly_deduction: number | null;
  half_day_enabled: boolean;
  half_day_threshold_minutes: number | null;
  absent_threshold_minutes: number | null;
  early_checkout_enabled: boolean;
  early_checkout_grace_minutes: number | null;
  early_checkout_deduction_enabled: boolean;
  overtime_enabled: boolean;
  overtime_min_minutes: number | null;
  overtime_rate_multiplier: number | null;
  created_at: string;
  updated_at: string;
};

export const LATE_DEDUCTION_TYPE_LABELS: Record<LateDeductionType, string> = {
  fixed: "Fixed amount per late day",
  per_minute: "Amount per late minute",
  percentage_of_daily: "Percentage of daily salary",
  salary_proportional: "Proportional to salary",
};

// A row scoped to a specific shift wins over the company-wide default
// (shift_id null) for that shift; everything else falls back to the
// default. Returns null if neither exists (attendance policy is entirely
// optional -- a company that never visits the settings page gets no
// deductions at all, not a crash).
export function resolveAttendancePolicy(
  policies: AttendancePolicy[],
  shiftId: string | null,
): AttendancePolicy | null {
  if (shiftId) {
    const specific = policies.find((p) => p.shift_id === shiftId);
    if (specific) return specific;
  }
  return policies.find((p) => p.shift_id === null) ?? null;
}
