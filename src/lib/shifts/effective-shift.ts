import type { createClient } from "@/lib/supabase/server";
import type { Shift } from "@/lib/types/shift";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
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
