export type Shift = {
  id: string;
  company_id: string;
  name: string;
  start_time: string;
  end_time: string;
  break_start: string | null;
  break_end: string | null;
  working_days: number[];
  grace_minutes: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export const WEEKDAY_VALUES = [1, 2, 3, 4, 5, 6, 0] as const;

// 0 = Sunday .. 6 = Saturday, matching JS Date#getDay(). Jan 4 1970 was a
// Sunday, so offsetting from there yields locale-correct short weekday names.
export function getWeekdayShortLabels(locale: string): Record<number, string> {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const labels: Record<number, string> = {};
  for (let day = 0; day < 7; day++) {
    labels[day] = formatter.format(new Date(1970, 0, 4 + day));
  }
  return labels;
}

export function formatTimeOfDay(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date(2000, 0, 1, hour, minute);
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatWorkingDays(
  days: number[],
  weekdayLabels: Record<number, string>,
  everyDayLabel: string,
): string {
  if (days.length === 7) return everyDayLabel;
  const sorted = [...days].sort(
    (a, b) => WEEKDAY_VALUES.indexOf(a as (typeof WEEKDAY_VALUES)[number]) -
      WEEKDAY_VALUES.indexOf(b as (typeof WEEKDAY_VALUES)[number]),
  );
  return sorted.map((d) => weekdayLabels[d]).join(", ");
}
