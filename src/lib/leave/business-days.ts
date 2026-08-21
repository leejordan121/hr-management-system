// Parses a plain "YYYY-MM-DD" as UTC midnight (note the "Z") and always
// reads/advances via the getUTC*/setUTCDate variants. A calendar date has no
// timezone of its own -- mixing a local-time parse (`new Date(\`${s}T00:00:00\`)`)
// with UTC-based getDay()/toISOString() shifts every date by one day on a
// server whose local timezone isn't UTC. Parsing and stepping in UTC
// throughout means the result never depends on where the process runs.
function parseIsoDateUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

// Counts days inclusive of both endpoints whose weekday is in workingDays
// (0 = Sunday .. 6 = Saturday, matching shifts.working_days and JS
// Date#getUTCDay()), minus any dates in holidayDates (resolved by the
// caller via resolveHolidayDatesInRange -- see
// src/lib/holidays/resolve-holidays.ts). Defaults to Mon-Fri so existing
// Leave call sites are unaffected.
export function countBusinessDays(
  startDate: string,
  endDate: string,
  holidayDates: Set<string> = new Set(),
  workingDays: number[] = [1, 2, 3, 4, 5],
): number {
  const start = parseIsoDateUtc(startDate);
  const end = parseIsoDateUtc(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }

  const workingDaySet = new Set(workingDays);
  let count = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getUTCDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (workingDaySet.has(day) && !holidayDates.has(iso)) count++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}
