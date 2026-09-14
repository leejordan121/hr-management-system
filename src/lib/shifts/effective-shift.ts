import { companyMinutesOfDay, companyWeekday } from "@/lib/company/timezone";
import type { createClient } from "@/lib/supabase/server";
import type { Shift } from "@/lib/types/shift";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

// Picks each employee's currently-effective shift assignment as of a given
// date, mirroring pickCurrentStructurePerEmployee's exact shape
// (src/lib/payroll/run-payroll.ts) for salary structures: the row with the
// latest effective_from that's still <= asOf, independent of query order.
// For the bulk (whole-company) call sites -- payroll, dashboard/team
// absence detection -- that can't afford one getEffectiveShift() round
// trip per employee.
export function pickShiftAssignmentPerEmployee<
  T extends { employee_id: string; effective_from: string; shift_id: string | null },
>(assignments: T[], asOf: string): Map<string, T> {
  const current = new Map<string, T>();
  for (const assignment of assignments) {
    if (assignment.effective_from > asOf) continue;
    const existing = current.get(assignment.employee_id);
    if (!existing || assignment.effective_from > existing.effective_from) {
      current.set(assignment.employee_id, assignment);
    }
  }
  return current;
}

const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];

// Employees can be assigned a shift directly (via employee_shift_
// assignments history, falling back to the live profiles.shift_id for
// anyone with no history row), or inherit their department's default
// shift; no shift anywhere means none at all (a plain Mon-Fri week only
// once resolveWorkingDays falls back further below). Shared by
// resolveWorkingDays and any call site that needs the shift itself (e.g.
// a "which shift is this employee on for this date" column), so the two
// can never resolve to a different shift for the same employee/date.
export function resolveShiftId(
  employee: { id: string; shift_id: string | null; department_id: string | null },
  departmentDefaultShift: Map<string, string | null>,
  currentAssignmentByEmployee?: Map<string, { shift_id: string | null }>,
): string | null {
  const assignment = currentAssignmentByEmployee?.get(employee.id);
  const effectiveShiftId = assignment ? assignment.shift_id : employee.shift_id;
  if (effectiveShiftId) return effectiveShiftId;
  if (employee.department_id) return departmentDefaultShift.get(employee.department_id) ?? null;
  return null;
}

// Employees can be assigned a shift directly (via employee_shift_
// assignments history, falling back to the live profiles.shift_id for
// anyone with no history row), or inherit their department's default
// shift; no shift anywhere means a plain Mon-Fri week. Moved here from
// payroll/run-payroll.ts since the dashboard's absence detection needs the
// exact same resolution and importing a payroll-named function for that
// was an awkward cross-module dependency.
export function resolveWorkingDays(
  employee: { id: string; shift_id: string | null; department_id: string | null },
  shiftWorkingDays: Map<string, number[]>,
  departmentDefaultShift: Map<string, string | null>,
  currentAssignmentByEmployee?: Map<string, { shift_id: string | null }>,
): number[] {
  const shiftId = resolveShiftId(employee, departmentDefaultShift, currentAssignmentByEmployee);
  if (shiftId) {
    const workingDays = shiftWorkingDays.get(shiftId);
    if (workingDays) return workingDays;
  }
  return DEFAULT_WORKING_DAYS;
}

// An employee's shift as of a given date is resolved from
// employee_shift_assignments history first (the max effective_from <=
// asOf), falling back to the live profiles.shift_id for an employee with
// no history row yet, then to their department's default shift.
//
// Deliberately does NOT filter shifts.is_active here: an employee already
// assigned to a since-deactivated shift keeps using it (is_active only
// gates the *picker* when assigning a NEW shift) -- deactivating a shift
// must not silently stop lateness evaluation for people still on it,
// which is exactly what filtering here used to cause (and which payroll's
// own shift resolution never did, so the two disagreed).
export async function getEffectiveShift(
  supabase: SupabaseClient,
  profile: { id: string; shift_id: string | null; department_id: string | null },
  asOf?: string,
): Promise<Shift | null> {
  const date = asOf ?? todayStr();

  const { data: assignment } = await supabase
    .from("employee_shift_assignments")
    .select("shift_id")
    .eq("employee_id", profile.id)
    .lte("effective_from", date)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  let shiftId = assignment ? assignment.shift_id : profile.shift_id;

  if (!shiftId && profile.department_id) {
    const { data: department } = await supabase
      .from("departments")
      .select("default_shift_id")
      .eq("id", profile.department_id)
      .maybeSingle();
    shiftId = department?.default_shift_id ?? null;
  }

  if (!shiftId) return null;

  const { data: shift } = await supabase
    .from("shifts")
    .select("*")
    .eq("id", shiftId)
    .maybeSingle<Shift>();

  return shift;
}

// Company timezone-aware: a shift's start_time is a wall-clock time in the
// company's own timezone, not the server's (Vercel runs functions in UTC).
// Weekday derivation goes through the shared companyWeekday() helper so
// this always agrees with the dashboard's absence detection, which used
// to derive it from plain UTC instead and could disagree on which day of
// the week "today" is for a company outside UTC.
export function isLateCheckIn(
  shift: Pick<Shift, "start_time" | "grace_minutes" | "working_days">,
  companyTimezone: string,
  checkInAt: Date,
): boolean {
  const weekday = companyWeekday(checkInAt, companyTimezone);
  if (!shift.working_days.includes(weekday)) {
    return false;
  }

  const localMinutes = companyMinutesOfDay(checkInAt, companyTimezone);
  const [startHour, startMinute] = shift.start_time.split(":").map(Number);
  const shiftStartMinutes = startHour * 60 + startMinute;

  return localMinutes > shiftStartMinutes + shift.grace_minutes;
}
