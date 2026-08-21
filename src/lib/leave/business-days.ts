// Counts days inclusive of both endpoints whose weekday is in workingDays
// (0 = Sunday .. 6 = Saturday, matching shifts.working_days and JS
// Date#getDay()), minus any dates in holidayDates (resolved by the caller
// via resolveHolidayDatesInRange -- see src/lib/holidays/resolve-holidays.ts).
// Defaults to Mon-Fri so existing Leave call sites are unaffected.
export function countBusinessDays(
  startDate: string,
  endDate: string,
  holidayDates: Set<string> = new Set(),
  workingDays: number[] = [1, 2, 3, 4, 5],
): number {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }

  const workingDaySet = new Set(workingDays);
  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (workingDaySet.has(day) && !holidayDates.has(iso)) count++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}
