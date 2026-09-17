import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCompanyTimezone } from "@/lib/company/timezone";
import { getAbsentEmployeeIds } from "@/lib/dashboard/queries";
import { addDays } from "@/lib/payroll/calculate";
import { pickShiftAssignmentPerEmployee, resolveShiftId } from "@/lib/shifts/effective-shift";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import {
  computeWorkedMinutes,
  computeWorkedMinutesAsOf,
  deriveLiveStatus,
  type AttendanceRecord,
  type LiveAttendanceStatus,
} from "@/lib/types/attendance";
import type { Employee } from "@/lib/types/employee";

import { TeamAttendanceManager, type AttendanceFilter } from "./team-attendance-manager";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function isoWeekStart(dateStr: string): string {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  return addDays(dateStr, -daysSinceMonday);
}

function monthStart(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

export default async function TeamAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; filter?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { date, filter } = await searchParams;
  const selectedDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayStr();
  const activeFilter: AttendanceFilter = filter === "absent" || filter === "on_break" ? filter : null;

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const canEdit = profile.role === "company_admin" || profile.role === "hr";

  const supabase = await createClient();
  // Managers get their own direct reports plus themself, not the whole
  // roster -- matches what managers_view_reports_attendance already lets
  // them see for the attendance rows themselves (and what the Today/This
  // week/This month hours below already compute for a manager's own row
  // via RLS), this just scopes the employee list to match instead of
  // silently excluding the manager's own row from a list built around
  // their own already-fetched hours data.
  let employeesQuery = supabase
    .from("profiles")
    .select("*")
    .eq("company_id", profile.company_id);
  if (!canEdit) {
    employeesQuery = employeesQuery.or(`manager_id.eq.${profile.id},id.eq.${profile.id}`);
  }

  const today = todayStr();
  const weekStart = isoWeekStart(today);
  const rangeStart = weekStart < monthStart(today) ? weekStart : monthStart(today);

  const [
    { data: employees },
    { data: records },
    { data: rangeRecords },
    { data: shifts },
    { data: departments },
    { data: shiftAssignments },
    pendingShiftRequestCount,
    companyTimezone,
  ] = await Promise.all([
    employeesQuery.order("full_name").returns<Employee[]>(),
    supabase
      .from("attendance")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("date", selectedDate)
      .returns<AttendanceRecord[]>(),
    // Powers the Today/This week/This month hours columns and the live
    // active/on-break status -- RLS scopes this the same way it already
    // scopes `records` above, so a manager only ever gets rows for their
    // own direct reports here too.
    supabase
      .from("attendance")
      .select("employee_id, date, check_in, check_out, break_start, break_end")
      .eq("company_id", profile.company_id)
      .gte("date", rangeStart)
      .lte("date", today)
      .returns<
        Pick<AttendanceRecord, "employee_id" | "date" | "check_in" | "check_out" | "break_start" | "break_end">[]
      >(),
    supabase.from("shifts").select("id, name").eq("company_id", profile.company_id),
    supabase.from("departments").select("id, default_shift_id").eq("company_id", profile.company_id),
    // Resolved as of the SELECTED date, not today -- Module D's
    // correctness rule (the shift effective ON THAT DATE), so paging to a
    // past date shows the shift that actually applied then, not whatever
    // the employee is on now.
    supabase
      .from("employee_shift_assignments")
      .select("employee_id, shift_id, effective_from")
      .eq("company_id", profile.company_id)
      .lte("effective_from", selectedDate),
    // Only a manager submits these -- admin/hr get their own review-queue
    // count elsewhere (the /approvals inbox), so this widget is scoped to
    // the manager's own team-attendance view only.
    profile.role === "manager"
      ? supabase
          .from("shift_change_requests")
          .select("*", { count: "exact", head: true })
          .eq("requested_by", profile.id)
          .eq("status", "pending")
          .then((r) => r.count ?? 0)
      : Promise.resolve(0),
    getCompanyTimezone(supabase, profile.company_id),
  ]);

  const shiftNameById = new Map((shifts ?? []).map((s) => [s.id, s.name]));
  const departmentDefaultShift = new Map((departments ?? []).map((d) => [d.id, d.default_shift_id]));
  const currentAssignments = pickShiftAssignmentPerEmployee(shiftAssignments ?? [], selectedDate);
  const shiftNameByEmployee: Record<string, string | null> = {};
  for (const employee of employees ?? []) {
    const shiftId = resolveShiftId(employee, departmentDefaultShift, currentAssignments);
    shiftNameByEmployee[employee.id] = shiftId ? (shiftNameById.get(shiftId) ?? null) : null;
  }

  const now = new Date();
  const todayMinutesByEmployee: Record<string, number> = {};
  const weekMinutesByEmployee: Record<string, number> = {};
  const monthMinutesByEmployee: Record<string, number> = {};
  const liveStatusByEmployee: Record<string, LiveAttendanceStatus> = {};
  const thisMonthStart = monthStart(today);

  for (const row of rangeRecords ?? []) {
    // "As of now" leniency (no check_out yet still counts, up to the
    // current moment) only makes sense for TODAY's row -- a still-open
    // check-in from a PAST day is a forgotten checkout, not ongoing work,
    // and must not be counted as having run all the way to now. Past days
    // use the same finished-day-only rule as everywhere else in the app.
    const isToday = row.date === today;
    const minutes = isToday ? computeWorkedMinutesAsOf(row, now) : (computeWorkedMinutes(row) ?? 0);
    if (isToday) {
      todayMinutesByEmployee[row.employee_id] = minutes;
      liveStatusByEmployee[row.employee_id] = deriveLiveStatus(row);
    }
    if (row.date >= weekStart) {
      weekMinutesByEmployee[row.employee_id] = (weekMinutesByEmployee[row.employee_id] ?? 0) + minutes;
    }
    if (row.date >= thisMonthStart) {
      monthMinutesByEmployee[row.employee_id] = (monthMinutesByEmployee[row.employee_id] ?? 0) + minutes;
    }
  }

  // Same shared absent/on-break definitions the dashboard cards use --
  // computed company-wide, then intersected with whatever this session is
  // already scoped to see (the whole company for HR/admin, this
  // manager's own team+self otherwise), so the drill-down list from a
  // dashboard card never disagrees with the count that linked here.
  let visibleEmployees = employees ?? [];
  if (activeFilter === "absent") {
    const absentIds = await getAbsentEmployeeIds(profile.company_id);
    visibleEmployees = visibleEmployees.filter((e) => absentIds.has(e.id));
  } else if (activeFilter === "on_break") {
    visibleEmployees = visibleEmployees.filter((e) => liveStatusByEmployee[e.id] === "on_break");
  }

  return (
    <>
      <SiteHeader title={t("/attendance/team")} />
      <div className="flex-1 p-6">
        <TeamAttendanceManager
          date={selectedDate}
          employees={visibleEmployees}
          records={records ?? []}
          todayMinutesByEmployee={todayMinutesByEmployee}
          weekMinutesByEmployee={weekMinutesByEmployee}
          monthMinutesByEmployee={monthMinutesByEmployee}
          liveStatusByEmployee={liveStatusByEmployee}
          shiftNameByEmployee={shiftNameByEmployee}
          canEdit={canEdit}
          canRequestShiftChange={profile.role === "manager"}
          pendingShiftRequestCount={pendingShiftRequestCount}
          activeFilter={activeFilter}
          companyTimezone={companyTimezone}
        />
      </div>
    </>
  );
}
