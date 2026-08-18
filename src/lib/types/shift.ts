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

// 0 = Sunday .. 6 = Saturday, matching JS Date#getDay().
export const WEEKDAY_LABELS: Record<number, string> = {
  0: "Sun",
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
};

export const WEEKDAY_VALUES = [1, 2, 3, 4, 5, 6, 0] as const;

export function formatTimeOfDay(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date(2000, 0, 1, hour, minute);
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatWorkingDays(days: number[]): string {
  if (days.length === 7) return "Every day";
  const sorted = [...days].sort(
    (a, b) => WEEKDAY_VALUES.indexOf(a as (typeof WEEKDAY_VALUES)[number]) -
      WEEKDAY_VALUES.indexOf(b as (typeof WEEKDAY_VALUES)[number]),
  );
  return sorted.map((d) => WEEKDAY_LABELS[d]).join(", ");
}
