import { AUDIT_ACTION_LABELS, AUDIT_LOG_TABLE_LABELS } from "@/lib/types/audit-log";
import { getCompanyTimezone, companyToday, companyWeekday } from "@/lib/company/timezone";
import { appliesToEmployee, isHolidayOn, isHolidayUpcoming } from "@/lib/holidays/resolve-holidays";
import { pickShiftAssignmentPerEmployee, resolveWorkingDays } from "@/lib/shifts/effective-shift";
import { createClient } from "@/lib/supabase/server";
import { deriveLiveStatus } from "@/lib/types/attendance";
import { EXPIRY_WARNING_DAYS } from "@/lib/types/document";
import { PAYROLL_ELIGIBLE_STATUSES } from "@/lib/types/payroll";

// Shared by the dashboard's "On break" count and the Team Attendance
// drill-down list, same reasoning as getAbsentEmployeeIds above it.
export async function getOnBreakEmployeeIds(companyId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: attendanceRows } = await supabase
    .from("attendance")
    .select("employee_id, check_in, check_out, break_start, break_end")
    .eq("company_id", companyId)
    .eq("date", today);

  const onBreakIds = (attendanceRows ?? [])
    .filter((row) => deriveLiveStatus(row) === "on_break")
    .map((row) => row.employee_id);

  return new Set(onBreakIds);
}

export async function getOnBreakTodayCount(companyId: string) {
  const onBreakIds = await getOnBreakEmployeeIds(companyId);
  return { onBreakToday: onBreakIds.size };
}

export async function getPlatformStats() {
  const supabase = await createClient();

  const [{ count: companyCount }, { count: userCount }, { count: companyOwnerCount }] = await Promise.all([
    supabase.from("companies").select("*", { count: "exact", head: true }),
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    // One company_admin per company is the normal shape (the account that
    // signed up and owns that company's billing), but nothing stops a
    // company from having more than one -- counted directly rather than
    // assumed to equal companyCount.
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "company_admin"),
  ]);

  return {
    companyCount: companyCount ?? 0,
    userCount: userCount ?? 0,
    companyOwnerCount: companyOwnerCount ?? 0,
  };
}

type DepartmentHeadcountRow = {
  department_id: string | null;
  departments: { name: string } | null;
};

export async function getCompanyHeadcountStats(companyId: string) {
  const supabase = await createClient();

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const startOfNextMonth = new Date(startOfMonth);
  startOfNextMonth.setMonth(startOfNextMonth.getMonth() + 1);

  const [
    { count: totalEmployees },
    { count: activeEmployees },
    { count: newThisMonth },
    { data: departmentRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("employee_status", "active"),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .gte("joining_date", startOfMonth.toISOString().slice(0, 10))
      .lt("joining_date", startOfNextMonth.toISOString().slice(0, 10)),
    supabase
      .from("profiles")
      .select("department_id, departments!profiles_department_id_fkey(name)")
      .eq("company_id", companyId)
      .not("department_id", "is", null)
      .returns<DepartmentHeadcountRow[]>(),
  ]);

  const headcountByDepartment = new Map<
    string,
    { id: string; name: string; count: number }
  >();

  for (const row of departmentRows ?? []) {
    if (!row.department_id) continue;
    const existing = headcountByDepartment.get(row.department_id);
    if (existing) {
      existing.count += 1;
    } else {
      headcountByDepartment.set(row.department_id, {
        id: row.department_id,
        name: row.departments?.name ?? "Unknown",
        count: 1,
      });
    }
  }

  return {
    totalEmployees: totalEmployees ?? 0,
    activeEmployees: activeEmployees ?? 0,
    newThisMonth: newThisMonth ?? 0,
    departmentHeadcount: Array.from(headcountByDepartment.values()).sort(
      (a, b) => b.count - a.count,
    ),
  };
}

// Birthdays/anniversaries recur yearly, so they can't be a plain date-range
// query — compare month/day against "today" and roll over to next year if
// it already passed this year.
function isWithinNextRecurrence(
  dateStr: string,
  today: Date,
  withinDays: number,
) {
  const date = new Date(dateStr);
  const next = new Date(today.getFullYear(), date.getMonth(), date.getDate());
  if (next < today) {
    next.setFullYear(today.getFullYear() + 1);
  }
  const diffDays = Math.ceil(
    (next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  return diffDays <= withinDays;
}

export async function getUpcomingEventStats(companyId: string, withinDays = 30) {
  const supabase = await createClient();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const warningDateStr = new Date(
    today.getTime() + withinDays * 24 * 60 * 60 * 1000,
  )
    .toISOString()
    .slice(0, 10);
  const todayStr = today.toISOString().slice(0, 10);

  const [{ data: birthdayRows }, { data: anniversaryRows }, { count: probationEndingSoon }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("date_of_birth")
        .eq("company_id", companyId)
        .not("date_of_birth", "is", null),
      supabase
        .from("profiles")
        .select("joining_date")
        .eq("company_id", companyId)
        .not("joining_date", "is", null),
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("employee_status", "probation")
        .not("probation_end_date", "is", null)
        .gte("probation_end_date", todayStr)
        .lte("probation_end_date", warningDateStr),
    ]);

  const upcomingBirthdays = (birthdayRows ?? []).filter(
    (row) =>
      row.date_of_birth &&
      isWithinNextRecurrence(row.date_of_birth, today, withinDays),
  ).length;

  const upcomingWorkAnniversaries = (anniversaryRows ?? []).filter(
    (row) =>
      row.joining_date &&
      isWithinNextRecurrence(row.joining_date, today, withinDays),
  ).length;

  return {
    upcomingBirthdays,
    upcomingWorkAnniversaries,
    probationEndingSoon: probationEndingSoon ?? 0,
  };
}

export async function getTodayAttendanceStats(companyId: string) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ count: checkedInToday }, { count: workingRemotely }, { count: lateToday }] =
    await Promise.all([
      supabase
        .from("attendance")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("date", today)
        .not("check_in", "is", null),
      supabase
        .from("attendance")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("date", today)
        .eq("status", "work_from_home"),
      supabase
        .from("attendance")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("date", today)
        .eq("status", "late"),
    ]);

  return {
    checkedInToday: checkedInToday ?? 0,
    workingRemotely: workingRemotely ?? 0,
    lateToday: lateToday ?? 0,
  };
}

// "Absent" isn't a value the attendance table ever gets populated with
// automatically (rows are only created reactively -- an employee checks in,
// or HR manually edits one), so this reconciles the same ingredients
// Payroll (run-payroll.ts) already reconciles for a date range, just for a
// single day: employee status, shift working days, holidays, and approved
// leave. Deliberately not gated on shift start time -- like checkedInToday,
// this is a plain as-of-now count that reads high early in the day and
// drops as people check in.
// The authoritative "who's actually absent today" definition, shared by
// the dashboard's count and the Team Attendance drill-down list so the
// two never disagree: scheduled to work today (per their shift's working
// days), not a holiday for them, not on approved leave, and no check-in
// (and not WFH/business-trip, which don't require a check-in either).
export async function getAbsentEmployeeIds(companyId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const timezone = await getCompanyTimezone(supabase, companyId);
  const today = companyToday(timezone);
  const todayWeekday = companyWeekday(new Date(), timezone);

  const [
    { data: employees },
    { data: shifts },
    { data: departments },
    { data: holidays },
    { data: onLeaveRows },
    { data: attendanceRows },
    { data: shiftAssignments },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, shift_id, department_id, branch_id")
      .eq("company_id", companyId)
      .in("employee_status", ["active", "probation"]),
    supabase.from("shifts").select("id, working_days").eq("company_id", companyId),
    supabase.from("departments").select("id, default_shift_id").eq("company_id", companyId),
    supabase
      .from("holidays")
      .select("date, is_recurring, branch_id, department_id")
      .eq("company_id", companyId),
    supabase
      .from("leave_requests")
      .select("employee_id")
      .eq("company_id", companyId)
      .eq("status", "approved")
      .lte("start_date", today)
      .gte("end_date", today),
    supabase
      .from("attendance")
      .select("employee_id, check_in, status")
      .eq("company_id", companyId)
      .eq("date", today),
    supabase
      .from("employee_shift_assignments")
      .select("employee_id, shift_id, effective_from")
      .eq("company_id", companyId)
      .lte("effective_from", today),
  ]);

  const shiftWorkingDays = new Map((shifts ?? []).map((s) => [s.id, s.working_days as number[]]));
  const departmentDefaultShift = new Map((departments ?? []).map((d) => [d.id, d.default_shift_id]));
  const onLeaveSet = new Set((onLeaveRows ?? []).map((r) => r.employee_id));
  const attendanceByEmployee = new Map((attendanceRows ?? []).map((a) => [a.employee_id, a]));
  const currentAssignments = pickShiftAssignmentPerEmployee(shiftAssignments ?? [], today);

  const absentIds = (employees ?? [])
    .filter((employee) => {
      const workingDays = resolveWorkingDays(employee, shiftWorkingDays, departmentDefaultShift, currentAssignments);
      if (!workingDays.includes(todayWeekday)) return false;
      if (isHolidayOn(holidays ?? [], today, employee)) return false;
      if (onLeaveSet.has(employee.id)) return false;

      const attendance = attendanceByEmployee.get(employee.id);
      if (attendance?.check_in) return false;
      if (attendance?.status === "work_from_home" || attendance?.status === "business_trip") return false;

      return true;
    })
    .map((employee) => employee.id);

  return new Set(absentIds);
}

export async function getAbsentTodayCount(companyId: string) {
  const absentIds = await getAbsentEmployeeIds(companyId);
  return { absentToday: absentIds.size };
}

export async function getLeaveStats(companyId: string) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ count: pendingLeaveRequests }, { data: onLeaveRows }] =
    await Promise.all([
      supabase
        .from("leave_requests")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("status", "pending"),
      supabase
        .from("leave_requests")
        .select("employee_id")
        .eq("company_id", companyId)
        .eq("status", "approved")
        .lte("start_date", today)
        .gte("end_date", today),
    ]);

  const onLeaveToday = new Set((onLeaveRows ?? []).map((r) => r.employee_id)).size;

  return {
    pendingLeaveRequests: pendingLeaveRequests ?? 0,
    onLeaveToday,
  };
}

export async function getOffboardingStats(companyId: string) {
  const supabase = await createClient();
  const [{ count: pendingRequests }, { count: activeCases }] = await Promise.all([
    supabase
      .from("offboardings")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "requested"),
    supabase
      .from("offboardings")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "active"),
  ]);

  return { pendingRequests: pendingRequests ?? 0, activeCases: activeCases ?? 0 };
}

export async function getApprovalStats(companyId: string) {
  const supabase = await createClient();
  const { count: pendingApprovals } = await supabase
    .from("approval_requests")
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId);

  return { pendingApprovals: pendingApprovals ?? 0 };
}

export async function getTimeTrackingStats(companyId: string) {
  const supabase = await createClient();
  const { count: pendingTimeEntries } = await supabase
    .from("time_entries")
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("status", "submitted");

  return { pendingTimeEntries: pendingTimeEntries ?? 0 };
}

export async function getExpenseStats(companyId: string) {
  const supabase = await createClient();
  const { count: pendingExpenseClaims } = await supabase
    .from("expenses")
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("status", "submitted");

  return { pendingExpenseClaims: pendingExpenseClaims ?? 0 };
}

export async function getPayrollStats(companyId: string) {
  const supabase = await createClient();

  const [{ count: draftPayRuns }, { data: activeEmployees }, { data: employeesWithSalary }] =
    await Promise.all([
      supabase
        .from("pay_runs")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("status", "draft"),
      supabase
        .from("profiles")
        .select("id")
        .eq("company_id", companyId)
        .in("employee_status", PAYROLL_ELIGIBLE_STATUSES),
      supabase.from("salary_structures").select("employee_id").eq("company_id", companyId),
    ]);

  // Compare active-employee IDs against employees-with-a-structure IDs
  // directly, rather than subtracting two independently-scoped counts --
  // a former employee's old salary_structures row (never deleted on
  // status change) would otherwise mask a real gap for a current one.
  const withSalary = new Set((employeesWithSalary ?? []).map((r) => r.employee_id));
  const employeesMissingSalarySetup = (activeEmployees ?? []).filter(
    (e) => !withSalary.has(e.id),
  ).length;

  return {
    draftPayRuns: draftPayRuns ?? 0,
    employeesMissingSalarySetup,
  };
}

// employeeScope narrows to holidays relevant to one person (company-wide
// plus their own branch/department); omit it for the HR-wide count, which
// cares about every holiday regardless of scope.
export async function getUpcomingHolidayCount(
  companyId: string,
  employeeScope?: { branch_id: string | null; department_id: string | null },
  withinDays = 30,
) {
  const supabase = await createClient();
  const { data: holidays } = await supabase
    .from("holidays")
    .select("date, is_recurring, branch_id, department_id")
    .eq("company_id", companyId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (holidays ?? []).filter(
    (h) =>
      (!employeeScope || appliesToEmployee(h, employeeScope)) &&
      isHolidayUpcoming(h, today, withinDays),
  ).length;
}

export async function getExpiringDocumentStats(companyId: string) {
  const supabase = await createClient();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const warningDate = new Date(today);
  warningDate.setDate(warningDate.getDate() + EXPIRY_WARNING_DAYS);
  const warningDateStr = warningDate.toISOString().slice(0, 10);

  // Deliberately no lower bound on expiry_date -- an already-expired
  // document needs MORE urgent attention than one that's merely upcoming,
  // so it stays counted here rather than falling out of both this stat
  // and the "expiring soon" filter once its date has passed.
  const [{ count: documentsExpiringSoon }, { count: contractsExpiringSoon }] =
    await Promise.all([
      supabase
        .from("employee_documents")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .not("expiry_date", "is", null)
        .lte("expiry_date", warningDateStr),
      supabase
        .from("employee_documents")
        .select("*", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("document_type", "employment_contract")
        .not("expiry_date", "is", null)
        .lte("expiry_date", warningDateStr),
    ]);

  return {
    documentsExpiringSoon: documentsExpiringSoon ?? 0,
    contractsExpiringSoon: contractsExpiringSoon ?? 0,
  };
}

export async function getGoalStats(companyId: string) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const { count: overdueGoals } = await supabase
    .from("goals")
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId)
    .neq("status", "completed")
    .not("deadline", "is", null)
    .lt("deadline", today);

  return { overdueGoals: overdueGoals ?? 0 };
}

// Simplified turnover formula (separations / current active headcount, not
// the more rigorous "average headcount over the period") -- there's no
// headcount-history table to compute a true average against, and this is
// the same simplification most small-company HR dashboards use. A
// completed offboarding (not just a requested one) is what actually counts
// as a separation, keyed off last_working_day the same way payroll/
// PAYROLL_ELIGIBLE_STATUSES already treats it as the effective exit date.
export async function getEmployeeTurnoverStats(companyId: string) {
  const supabase = await createClient();
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const oneYearAgoStr = oneYearAgo.toISOString().slice(0, 10);

  const [{ count: separationsLast12Months }, { count: activeEmployees }] = await Promise.all([
    supabase
      .from("offboardings")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "completed")
      .gte("last_working_day", oneYearAgoStr),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("employee_status", "active"),
  ]);

  const turnoverRate =
    activeEmployees && activeEmployees > 0
      ? Math.round(((separationsLast12Months ?? 0) / activeEmployees) * 1000) / 10
      : 0;

  return {
    separationsLast12Months: separationsLast12Months ?? 0,
    turnoverRate,
  };
}

export async function getRecentAuditActivity(companyId: string) {
  const supabase = await createClient();

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [{ count: recentActivityCount }, { data: latestRows }] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .gte("created_at", sevenDaysAgo.toISOString()),
    supabase
      .from("audit_logs")
      .select("actor_name, table_name, action")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  const latest = latestRows?.[0] as
    | { actor_name: string; table_name: string; action: string }
    | undefined;

  return {
    recentActivityCount: recentActivityCount ?? 0,
    // Deliberately a simpler one-line description than the full humanized
    // sentence used on /company/audit-logs (see src/lib/audit/summarize.ts)
    // -- the dashboard shouldn't pull in batched employee-name resolution
    // just to render a glanceable stat card.
    latestActivitySummary: latest
      ? `${latest.actor_name} ${AUDIT_ACTION_LABELS[latest.action as keyof typeof AUDIT_ACTION_LABELS]?.toLowerCase() ?? latest.action} a ${AUDIT_LOG_TABLE_LABELS[latest.table_name as keyof typeof AUDIT_LOG_TABLE_LABELS]?.toLowerCase() ?? latest.table_name}`
      : null,
  };
}
