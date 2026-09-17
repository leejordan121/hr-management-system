// Every company has a timezone (companies.timezone, default 'UTC') that
// wall-clock times -- a shift's start_time, an HR-entered check-in time --
// are always relative to, never the server's own clock (Vercel runs
// functions in UTC). This is the one shared place that math lives, instead
// of every caller inlining its own Intl.DateTimeFormat plumbing.

import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export async function getCompanyTimezone(supabase: SupabaseClient, companyId: string): Promise<string> {
  const { data } = await supabase.from("companies").select("timezone").eq("id", companyId).maybeSingle();
  return data?.timezone ?? "UTC";
}

// The wall-clock date (YYYY-MM-DD) a given instant falls on on the
// company's own clock -- e.g. a 02:00-local check-in for a UTC+5 company
// can already be "tomorrow" in UTC.
export function companyDateOf(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function companyToday(timezone: string): string {
  return companyDateOf(new Date(), timezone);
}

// 0 = Sunday .. 6 = Saturday, matching JS Date#getDay() and
// shifts.working_days -- shared by isLateCheckIn and the absence-detection
// logic so the two never disagree on which day of the week "today" is.
export function companyWeekday(instant: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, weekday: "short" }).formatToParts(instant);
  const label = parts.find((p) => p.type === "weekday")?.value ?? "";
  return WEEKDAY_INDEX[label] ?? instant.getUTCDay();
}

// Minutes since midnight, company-local -- the shared low-level piece
// isLateCheckIn and the attendance policy engine's late-minutes
// calculation both build on, so "how late" is always computed the same
// way regardless of which one asks.
export function companyMinutesOfDay(instant: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

// "HH:MM" (24-hour) a given instant reads as on the company's own clock --
// for populating a <input type="time"> or a table cell with the SAME wall-
// clock value zonedTimeToUtcIso() was given when the instant was stored,
// regardless of the viewer's own browser/OS timezone. Using the browser's
// local time here instead (e.g. plain `Date#getHours()`) is exactly the
// bug this exists to avoid: a company-local "14:00" check-in, viewed from
// a browser set to Pacific time, would otherwise silently render as
// "06:00" -- the stored instant is correct, only the display was wrong.
export function companyTimeOfDay(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

// Converts a wall-clock date+time as understood in the company's timezone
// into the correct UTC instant, without pulling in a timezone library
// (matching this codebase's preference for a small hand-rolled solution --
// e.g. its own user-agent parser -- over an extra dependency). Standard
// round-trip trick: guess the instant as if the wall-clock time were UTC,
// see what wall-clock time that guess actually renders as in the target
// zone, and correct by the difference.
export function zonedTimeToUtcIso(dateStr: string, timeStr: string, timezone: string): string {
  const guess = new Date(`${dateStr}T${timeStr}:00Z`);

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(guess);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);

  const asIfUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const diff = guess.getTime() - asIfUtc;
  return new Date(guess.getTime() + diff).toISOString();
}
