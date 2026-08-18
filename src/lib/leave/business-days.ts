// Counts Mon-Fri days inclusive of both endpoints, minus any dates in
// holidayDates (resolved by the caller via resolveHolidayDatesInRange --
// see src/lib/holidays/resolve-holidays.ts).
export function countBusinessDays(
  startDate: string,
  endDate: string,
  holidayDates: Set<string> = new Set(),
): number {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }

  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidayDates.has(iso)) count++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}
