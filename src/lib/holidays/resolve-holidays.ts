import type { Holiday } from "@/lib/types/holiday";

type HolidayScope = Pick<Holiday, "date" | "is_recurring" | "branch_id" | "department_id">;
type EmployeeScope = { branch_id: string | null; department_id: string | null };

// Only reads branch_id/department_id, so it works for anything using the
// same nullable-scope convention (a null branch_id/department_id means
// "applies company-wide") -- Holidays and Announcements both do.
export function appliesToEmployee(
  scoped: { branch_id: string | null; department_id: string | null },
  employee: EmployeeScope,
): boolean {
  if (scoped.branch_id && scoped.branch_id !== employee.branch_id) return false;
  if (scoped.department_id && scoped.department_id !== employee.department_id) return false;
  return true;
}

// A recurring holiday's stored `date` is just a month/day pattern (the year
// it happened to be entered in is irrelevant) -- this resolves which actual
// calendar dates within [startDate, endDate] it lands on, spanning however
// many years that range covers.
export function resolveHolidayDatesInRange(
  holidays: HolidayScope[],
  startDate: string,
  endDate: string,
  employee: EmployeeScope,
): Set<string> {
  const dates = new Set<string>();
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);

  for (const holiday of holidays) {
    if (!appliesToEmployee(holiday, employee)) continue;

    if (!holiday.is_recurring) {
      if (holiday.date >= startDate && holiday.date <= endDate) {
        dates.add(holiday.date);
      }
      continue;
    }

    const [, month, day] = holiday.date.split("-");
    for (let year = start.getFullYear(); year <= end.getFullYear(); year++) {
      const candidate = `${year}-${month}-${day}`;
      const candidateDate = new Date(`${candidate}T00:00:00`);
      if (candidateDate >= start && candidateDate <= end) {
        dates.add(candidate);
      }
    }
  }

  return dates;
}

// Used for a single-day check (e.g. "is today a holiday for this employee").
export function isHolidayOn(
  holidays: HolidayScope[],
  date: string,
  employee: EmployeeScope,
): boolean {
  return resolveHolidayDatesInRange(holidays, date, date, employee).size > 0;
}

// Same single-day check, but returns the matching holiday (for display,
// e.g. "Today is a holiday: Christmas") rather than just a boolean.
export function findHolidayOn<T extends HolidayScope>(
  holidays: T[],
  date: string,
  employee: EmployeeScope,
): T | null {
  for (const holiday of holidays) {
    if (!appliesToEmployee(holiday, employee)) continue;
    const dates = resolveHolidayDatesInRange([holiday], date, date, employee);
    if (dates.size > 0) return holiday;
  }
  return null;
}

// Dashboard "upcoming holidays" count -- respects each row's own
// is_recurring flag, unlike birthdays/anniversaries which are always
// recurring by nature.
export function isHolidayUpcoming(
  holiday: Pick<Holiday, "date" | "is_recurring">,
  today: Date,
  withinDays: number,
): boolean {
  if (!holiday.is_recurring) {
    const date = new Date(`${holiday.date}T00:00:00`);
    const diffDays = Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= withinDays;
  }

  const date = new Date(`${holiday.date}T00:00:00`);
  const next = new Date(today.getFullYear(), date.getMonth(), date.getDate());
  if (next < today) {
    next.setFullYear(today.getFullYear() + 1);
  }
  const diffDays = Math.ceil((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= withinDays;
}
