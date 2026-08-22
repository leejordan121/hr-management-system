// UTC-safe month-grid math -- parsing/constructing with Date.UTC and reading
// back via getUTC* avoids the grid shifting by a day depending on the
// server's or browser's local timezone (the same class of bug fixed in
// src/lib/leave/business-days.ts).
function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// The calendar always shows full weeks (Sunday-Saturday), so a month's grid
// includes the trailing days of the previous month and the leading days of
// the next month needed to fill the first/last row.
export function getMonthGridRange(year: number, month: number): { start: string; end: string } {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastOfMonth = new Date(Date.UTC(year, month, 0));

  const gridStart = new Date(firstOfMonth);
  gridStart.setUTCDate(gridStart.getUTCDate() - gridStart.getUTCDay());

  const gridEnd = new Date(lastOfMonth);
  gridEnd.setUTCDate(gridEnd.getUTCDate() + (6 - gridEnd.getUTCDay()));

  return { start: toIsoDate(gridStart), end: toIsoDate(gridEnd) };
}

export function getMonthGridDates(year: number, month: number): string[] {
  const { start, end } = getMonthGridRange(year, month);
  const dates: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  while (cursor <= endDate) {
    dates.push(toIsoDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
