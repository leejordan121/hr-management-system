import type { createClient } from "@/lib/supabase/server";
import type { Shift } from "@/lib/types/shift";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

// An employee's shift is either assigned directly, or inherited from their
// department's default shift.
export async function getEffectiveShift(
  supabase: SupabaseClient,
  profile: { shift_id: string | null; department_id: string | null },
): Promise<Shift | null> {
  let shiftId = profile.shift_id;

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
    .eq("is_active", true)
    .maybeSingle<Shift>();

  return shift;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

// Company timezone-aware: a shift's start_time is a wall-clock time in the
// company's own timezone, not the server's (Vercel runs functions in UTC).
export function isLateCheckIn(
  shift: Pick<Shift, "start_time" | "grace_minutes" | "working_days">,
  companyTimezone: string,
  checkInAt: Date,
): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: companyTimezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(checkInAt);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = WEEKDAY_INDEX[get("weekday")];
  if (weekday === undefined || !shift.working_days.includes(weekday)) {
    return false;
  }

  const localMinutes = Number(get("hour")) * 60 + Number(get("minute"));
  const [startHour, startMinute] = shift.start_time.split(":").map(Number);
  const shiftStartMinutes = startHour * 60 + startMinute;

  return localMinutes > shiftStartMinutes + shift.grace_minutes;
}
