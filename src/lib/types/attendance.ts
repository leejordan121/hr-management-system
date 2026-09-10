export type AttendanceStatus =
  | "present"
  | "absent"
  | "late"
  | "half_day"
  | "holiday"
  | "weekend"
  | "leave"
  | "work_from_home"
  | "business_trip";

export type AttendanceRecord = {
  id: string;
  company_id: string;
  employee_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  break_start: string | null;
  break_end: string | null;
  status: AttendanceStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  half_day: "Half day",
  holiday: "Holiday",
  weekend: "Weekend",
  leave: "Leave",
  work_from_home: "Work from home",
  business_trip: "Business trip",
};

// Total worked minutes, minus any break taken. Null if not checked out yet,
// or currently on an open (not-yet-ended) break.
export function computeWorkedMinutes(record: {
  check_in: string | null;
  check_out: string | null;
  break_start: string | null;
  break_end: string | null;
}): number | null {
  if (!record.check_in || !record.check_out) return null;

  const checkIn = new Date(record.check_in).getTime();
  const checkOut = new Date(record.check_out).getTime();
  let breakMinutes = 0;

  if (record.break_start && record.break_end) {
    breakMinutes =
      (new Date(record.break_end).getTime() -
        new Date(record.break_start).getTime()) /
      60000;
  }

  return Math.max(0, Math.round((checkOut - checkIn) / 60000) - breakMinutes);
}

export function formatMinutes(minutes: number | null): string {
  if (minutes === null) return "—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export type LiveAttendanceStatus = "not_checked_in" | "active" | "on_break" | "checked_out";

// Based on *today's* record only -- a manager/HR "is this person working
// right now" view, distinct from computeWorkedMinutes's finished-day-only
// totals.
export function deriveLiveStatus(
  record:
    | { check_in: string | null; check_out: string | null; break_start: string | null; break_end: string | null }
    | null
    | undefined,
): LiveAttendanceStatus {
  if (!record?.check_in) return "not_checked_in";
  if (record.check_out) return "checked_out";
  if (record.break_start && !record.break_end) return "on_break";
  return "active";
}

// Like computeWorkedMinutes, but never returns null for an in-progress day
// -- counts up to `asOf` instead of requiring check_out, and counts time
// spent on a still-open break as break time up to `asOf` too. Meant for
// live team-facing totals (today's running hours, week-to-date,
// month-to-date), where "still working, no total yet" would otherwise
// make every current day silently drop out of a sum.
export function computeWorkedMinutesAsOf(
  record: {
    check_in: string | null;
    check_out: string | null;
    break_start: string | null;
    break_end: string | null;
  },
  asOf: Date,
): number {
  if (!record.check_in) return 0;

  const checkIn = new Date(record.check_in).getTime();
  const checkOut = record.check_out ? new Date(record.check_out).getTime() : asOf.getTime();

  let breakMinutes = 0;
  if (record.break_start) {
    const breakStart = new Date(record.break_start).getTime();
    const breakEnd = record.break_end ? new Date(record.break_end).getTime() : asOf.getTime();
    breakMinutes = (breakEnd - breakStart) / 60000;
  }

  return Math.max(0, Math.round((checkOut - checkIn) / 60000) - breakMinutes);
}
