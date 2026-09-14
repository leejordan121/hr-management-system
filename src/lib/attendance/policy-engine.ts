// Pure attendance-policy math -- no Supabase access. The caller (payroll's
// run-payroll.ts) resolves attendance rows, the shift effective on each
// specific attendance date (never "current" -- Module D's correctness
// rule), and the applicable policy, then calls these.
//
// Scope for this pass: late-arrival deduction and the half-day threshold
// overriding it, matching the two concrete cases actually asked for
// ("after how many minutes late is salary deducted, and how much" / "after
// how many hours late does it count as a half day"). Early-checkout and
// overtime have full settings support (attendance_policies has the
// columns, the settings page lets HR configure them) but are NOT yet
// wired into an actual payroll deduction/credit -- stated here plainly
// rather than half-built, same as this codebase's existing "no backup
// codes" 2FA notice.

import { companyMinutesOfDay, companyWeekday } from "@/lib/company/timezone";
import { resolveAttendancePolicy, type AttendancePolicy } from "@/lib/types/attendance-policy";

export type AttendanceRowForDeduction = {
  employee_id: string;
  date: string;
  check_in: string | null;
  status: string;
};

export type ShiftForDeduction = {
  id: string;
  start_time: string;
  end_time: string;
  grace_minutes: number;
  working_days: number[];
};

function roundTo(n: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

// Statuses that never accrue a late deduction regardless of check-in time
// -- these already exist as real attendance_status values, so no new
// schema is needed to express "don't penalize this day".
const EXEMPT_STATUSES = new Set(["work_from_home", "business_trip", "leave", "holiday", "weekend"]);

function shiftDurationMinutes(shift: Pick<ShiftForDeduction, "start_time" | "end_time">): number {
  const [startHour, startMinute] = shift.start_time.split(":").map(Number);
  const [endHour, endMinute] = shift.end_time.split(":").map(Number);
  const start = startHour * 60 + startMinute;
  let end = endHour * 60 + endMinute;
  if (end <= start) end += 24 * 60; // crosses midnight
  return end - start;
}

// Minutes a check-in was past the shift's start_time + grace_minutes, in
// the company's own timezone. 0 for an exempt status, a non-working day,
// or a missing check-in/shift.
export function computeLateMinutes(
  row: Pick<AttendanceRowForDeduction, "check_in" | "status">,
  shift: ShiftForDeduction | null,
  companyTimezone: string,
): number {
  if (!row.check_in || !shift || EXEMPT_STATUSES.has(row.status)) return 0;

  const checkInAt = new Date(row.check_in);
  const weekday = companyWeekday(checkInAt, companyTimezone);
  if (!shift.working_days.includes(weekday)) return 0;

  const localMinutes = companyMinutesOfDay(checkInAt, companyTimezone);
  const [startHour, startMinute] = shift.start_time.split(":").map(Number);
  const graceEnd = startHour * 60 + startMinute + shift.grace_minutes;
  return Math.max(0, localMinutes - graceEnd);
}

// A half-day threshold crossing overrides the normal late formula with a
// flat half-day's pay -- "half day" means losing half a day's wages, not
// a bigger version of the per-minute late fee.
export function computeDeductionForLateMinutes(
  lateMinutes: number,
  dailyRate: number,
  shift: Pick<ShiftForDeduction, "start_time" | "end_time">,
  policy: AttendancePolicy,
): number {
  if (lateMinutes <= 0) return 0;

  if (policy.half_day_enabled && policy.half_day_threshold_minutes != null && lateMinutes >= policy.half_day_threshold_minutes) {
    return roundTo(Math.min(dailyRate * 0.5, policy.max_daily_deduction ?? Infinity), 2);
  }

  if (!policy.late_deduction_enabled) return 0;

  let amount = 0;
  switch (policy.late_deduction_type) {
    case "fixed":
      amount = policy.late_deduction_amount ?? 0;
      break;
    case "per_minute":
      amount = (policy.late_deduction_amount ?? 0) * lateMinutes;
      break;
    case "percentage_of_daily":
      amount = dailyRate * ((policy.late_deduction_amount ?? 0) / 100);
      break;
    case "salary_proportional": {
      const duration = shiftDurationMinutes(shift);
      amount = duration > 0 ? dailyRate * (lateMinutes / duration) : 0;
      break;
    }
    default:
      amount = 0;
  }

  if (policy.max_daily_deduction != null) {
    amount = Math.min(amount, policy.max_daily_deduction);
  }
  return roundTo(Math.max(0, amount), 2);
}

// Aggregates one total late/half-day deduction per employee across a pay
// period, respecting each policy's monthly cap as a running total (not
// just a per-incident cap). Returns only employees with a non-zero total.
export function computeAttendanceDeductionsForPeriod(input: {
  attendanceRows: AttendanceRowForDeduction[];
  resolveShiftId: (employeeId: string, date: string) => string | null;
  shiftsById: Map<string, ShiftForDeduction>;
  policies: AttendancePolicy[];
  companyTimezone: string;
  dailyRateByEmployee: Map<string, number>;
}): Map<string, number> {
  const totalByEmployee = new Map<string, number>();

  for (const row of input.attendanceRows) {
    const shiftId = input.resolveShiftId(row.employee_id, row.date);
    const shift = shiftId ? (input.shiftsById.get(shiftId) ?? null) : null;
    if (!shift) continue;

    const lateMinutes = computeLateMinutes(row, shift, input.companyTimezone);
    if (lateMinutes <= 0) continue;

    const policy = resolveAttendancePolicy(input.policies, shiftId);
    if (!policy) continue;

    const dailyRate = input.dailyRateByEmployee.get(row.employee_id) ?? 0;
    let amount = computeDeductionForLateMinutes(lateMinutes, dailyRate, shift, policy);
    if (amount <= 0) continue;

    if (policy.max_monthly_deduction != null) {
      const soFar = totalByEmployee.get(row.employee_id) ?? 0;
      amount = Math.min(amount, Math.max(0, policy.max_monthly_deduction - soFar));
    }
    if (amount <= 0) continue;

    totalByEmployee.set(row.employee_id, roundTo((totalByEmployee.get(row.employee_id) ?? 0) + amount, 2));
  }

  return totalByEmployee;
}
