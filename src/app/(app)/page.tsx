import {
  Activity,
  BarChart3,
  Building,
  Building2,
  Cake,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarX,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Coffee,
  FileClock,
  FileText,
  FileWarning,
  FileX,
  Home,
  ListTodo,
  LogIn,
  Megaphone,
  PartyPopper,
  Percent,
  Receipt,
  Target,
  Timer,
  TrendingDown,
  UserCheck,
  UserCircle,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { DashboardGreeting } from "@/components/dashboard/dashboard-greeting";
import { StatCard } from "@/components/dashboard/stat-card";
import { SiteHeader } from "@/components/site-header";
import { getCompanyTimezone } from "@/lib/company/timezone";
import { appliesToEmployee } from "@/lib/holidays/resolve-holidays";
import { computeProfileCompletion } from "@/lib/profile/completion";
import {
  getAbsentEmployeeIds,
  getAbsentTodayCount,
  getCompanyHeadcountStats,
  getEmployeeTurnoverStats,
  getExpenseStats,
  getExpiringDocumentStats,
  getApprovalStats,
  getGoalStats,
  getLeaveStats,
  getOffboardingStats,
  getOnBreakEmployeeIds,
  getOnBreakTodayCount,
  getPayrollStats,
  getRecentAuditActivity,
  getTimeTrackingStats,
  getPlatformStats,
  getTodayAttendanceStats,
  getUpcomingEventStats,
  getUpcomingHolidayCount,
} from "@/lib/dashboard/queries";
import { getEffectiveShift } from "@/lib/shifts/effective-shift";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import {
  computeWorkedMinutes,
  formatMinutes,
  type AttendanceRecord,
} from "@/lib/types/attendance";
import { formatTimeOfDay } from "@/lib/types/shift";

function DashboardSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {children}
      </div>
    </section>
  );
}

export default async function DashboardPage() {
  const profile = await getCurrentProfile();

  // The (app) layout already redirects when there's no profile.
  if (!profile) return null;

  const displayName = profile.full_name ?? profile.email;

  if (profile.role === "super_admin") {
    return <SuperAdminDashboard name={displayName} />;
  }

  if (profile.role === "company_admin" || profile.role === "hr") {
    return (
      <HrAdminDashboard companyId={profile.company_id!} name={displayName} />
    );
  }

  if (profile.role === "manager") {
    return (
      <ManagerDashboard name={displayName} managerId={profile.id} companyId={profile.company_id!} />
    );
  }

  return <EmployeeDashboard name={displayName} employeeId={profile.id} />;
}

async function SuperAdminDashboard({ name }: { name: string }) {
  const stats = await getPlatformStats();
  const t = await getTranslations("nav");
  const td = await getTranslations("dashboard");

  return (
    <>
      <SiteHeader title={t("/")} />
      <div className="flex flex-1 flex-col gap-6 p-6">
        <DashboardGreeting
          name={name}
          subtitle={td("subtitleSuperAdmin")}
        />
        <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          {td("superAdminNotice")}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={td("statCompanies")}
            value={stats.companyCount}
            icon={<Building2 className="size-4" />}
            tone="primary"
            href="/super-admin/companies"
          />
          <StatCard
            label={td("statCompanyOwners")}
            value={stats.companyOwnerCount}
            description={td("descOutOfTotalUsers", { count: stats.userCount })}
            icon={<Users className="size-4" />}
            tone="success"
            href="/super-admin/users?role=company_admin"
          />
        </div>
      </div>
    </>
  );
}

async function HrAdminDashboard({
  companyId,
  name,
}: {
  companyId: string;
  name: string;
}) {
  const [
    stats,
    eventStats,
    documentStats,
    attendanceStats,
    leaveStats,
    upcomingHolidays,
    expenseStats,
    payrollStats,
    offboardingStats,
    timeTrackingStats,
    approvalStats,
    auditStats,
    absentStats,
    goalStats,
    turnoverStats,
    onBreakStats,
  ] = await Promise.all([
    getCompanyHeadcountStats(companyId),
    getUpcomingEventStats(companyId),
    getExpiringDocumentStats(companyId),
    getTodayAttendanceStats(companyId),
    getLeaveStats(companyId),
    getUpcomingHolidayCount(companyId),
    getExpenseStats(companyId),
    getPayrollStats(companyId),
    getOffboardingStats(companyId),
    getTimeTrackingStats(companyId),
    getApprovalStats(companyId),
    getRecentAuditActivity(companyId),
    getAbsentTodayCount(companyId),
    getGoalStats(companyId),
    getEmployeeTurnoverStats(companyId),
    getOnBreakTodayCount(companyId),
  ]);

  const t = await getTranslations("nav");
  const td = await getTranslations("dashboard");

  return (
    <>
      <SiteHeader title={t("/")} />
      <div className="flex flex-1 flex-col gap-8 p-6">
        <DashboardGreeting
          name={name}
          subtitle={td("subtitleAdminHr")}
        />

        <DashboardSection title={td("sectionWorkforce")}>
          <StatCard
            label={td("statTotalEmployees")}
            value={stats.totalEmployees}
            icon={<Users className="size-4" />}
            tone="primary"
            href="/employees"
          />
          <StatCard
            label={td("statActiveEmployees")}
            value={stats.activeEmployees}
            icon={<UserCheck className="size-4" />}
            tone="success"
            href="/employees?status=active"
          />
          <StatCard
            label={td("statNewEmployeesThisMonth")}
            value={stats.newThisMonth}
            icon={<UserPlus className="size-4" />}
            tone="primary"
            description={td("descByJoiningDate")}
            href="/employees"
          />
          <StatCard
            label={td("statOffboardingRequests")}
            value={offboardingStats.pendingRequests}
            description={
              offboardingStats.activeCases > 0
                ? td("descCasesInProgress", { count: offboardingStats.activeCases })
                : td("descAwaitingReview")
            }
            icon={<TrendingDown className="size-4" />}
            tone={offboardingStats.pendingRequests > 0 ? "warning" : "muted"}
            href="/offboarding/team"
          />
          <StatCard
            label={td("statEmployeeTurnover")}
            value={`${turnoverStats.turnoverRate}%`}
            description={td("descSeparationsLast12Months", {
              count: turnoverStats.separationsLast12Months,
            })}
            icon={<Percent className="size-4" />}
            tone={turnoverStats.turnoverRate > 0 ? "primary" : "muted"}
            href="/offboarding/team"
          />
        </DashboardSection>

        <DashboardSection title={td("sectionToday")}>
          <StatCard
            label={td("statTodaysAttendance")}
            value={attendanceStats.checkedInToday}
            icon={<CalendarCheck className="size-4" />}
            tone="success"
            description={td("descOutOfActiveEmployees", { count: stats.activeEmployees })}
            href="/attendance/team"
          />
          <StatCard
            label={td("statEmployeesOnLeaveToday")}
            value={leaveStats.onLeaveToday}
            icon={<CalendarClock className="size-4" />}
            tone={leaveStats.onLeaveToday > 0 ? "primary" : "muted"}
            href="/leave/team"
          />
          <StatCard
            label={td("statEmployeesAbsentToday")}
            value={absentStats.absentToday}
            icon={<CalendarX className="size-4" />}
            tone={absentStats.absentToday > 0 ? "warning" : "muted"}
            href="/attendance/team?filter=absent"
          />
          <StatCard
            label={td("statEmployeesOnBreak")}
            value={onBreakStats.onBreakToday}
            icon={<Coffee className="size-4" />}
            tone={onBreakStats.onBreakToday > 0 ? "primary" : "muted"}
            href="/attendance/team?filter=on_break"
          />
          <StatCard
            label={td("statEmployeesWorkingRemotely")}
            value={attendanceStats.workingRemotely}
            icon={<Home className="size-4" />}
            tone="primary"
            href="/attendance/team"
          />
          <StatCard
            label={td("statLateEmployees")}
            value={attendanceStats.lateToday}
            icon={<Clock className="size-4" />}
            tone={attendanceStats.lateToday > 0 ? "warning" : "muted"}
            description={td("descLateGracePeriod")}
            href="/attendance/team"
          />
        </DashboardSection>

        <DashboardSection title={td("sectionNeedsAttention")}>
          <StatCard
            label={td("statPendingLeaveRequests")}
            value={leaveStats.pendingLeaveRequests}
            icon={<FileClock className="size-4" />}
            tone={leaveStats.pendingLeaveRequests > 0 ? "warning" : "muted"}
            href="/leave/team"
          />
          <StatCard
            label={td("statPendingExpenseClaims")}
            value={expenseStats.pendingExpenseClaims}
            icon={<Receipt className="size-4" />}
            tone={expenseStats.pendingExpenseClaims > 0 ? "warning" : "muted"}
            href="/expenses/team"
          />
          <StatCard
            label={td("statPendingTimesheets")}
            value={timeTrackingStats.pendingTimeEntries}
            description={td("descAwaitingReview")}
            icon={<ClipboardList className="size-4" />}
            tone={timeTrackingStats.pendingTimeEntries > 0 ? "warning" : "muted"}
            href="/time-entries/review"
          />
          <StatCard
            label={td("statPendingApprovals")}
            value={approvalStats.pendingApprovals}
            description={td("descAcrossModules")}
            icon={<ClipboardCheck className="size-4" />}
            tone={approvalStats.pendingApprovals > 0 ? "warning" : "muted"}
            href="/approvals"
          />
          <StatCard
            label={td("statContractsExpiringSoon")}
            value={documentStats.contractsExpiringSoon}
            icon={<FileWarning className="size-4" />}
            tone={documentStats.contractsExpiringSoon > 0 ? "warning" : "muted"}
            description={td("descWithinNext30Days")}
            href="/company/documents?expiring=1&type=employment_contract"
          />
          <StatCard
            label={td("statDocumentsExpiringSoon")}
            value={documentStats.documentsExpiringSoon}
            icon={<FileX className="size-4" />}
            tone={documentStats.documentsExpiringSoon > 0 ? "warning" : "muted"}
            description={td("descWithinNext30Days")}
            href="/company/documents?expiring=1"
          />
          <StatCard
            label={td("statProbationEndingSoon")}
            value={eventStats.probationEndingSoon}
            icon={<Timer className="size-4" />}
            tone={eventStats.probationEndingSoon > 0 ? "warning" : "muted"}
            description={td("descWithinNext30Days")}
            href="/employees?status=probation"
          />
          <StatCard
            label={td("statOverdueGoals")}
            value={goalStats.overdueGoals}
            icon={<Target className="size-4" />}
            tone={goalStats.overdueGoals > 0 ? "warning" : "muted"}
            href="/goals/team"
          />
        </DashboardSection>

        <DashboardSection title={td("sectionUpcoming")}>
          <StatCard
            label={td("statUpcomingHolidays")}
            value={upcomingHolidays}
            description={td("descWithinNext30Days")}
            icon={<CalendarDays className="size-4" />}
            tone="primary"
            href="/company/holidays"
          />
          <StatCard
            label={td("statUpcomingBirthdays")}
            value={eventStats.upcomingBirthdays}
            icon={<Cake className="size-4" />}
            tone="primary"
            description={td("descWithinNext30Days")}
            href="/employees"
          />
          <StatCard
            label={td("statUpcomingWorkAnniversaries")}
            value={eventStats.upcomingWorkAnniversaries}
            icon={<PartyPopper className="size-4" />}
            tone="primary"
            description={td("descWithinNext30Days")}
            href="/employees"
          />
        </DashboardSection>

        <DashboardSection title={td("sectionFinanceReports")}>
          <StatCard
            label={td("statPayrollSummary")}
            value={payrollStats.draftPayRuns}
            description={
              payrollStats.employeesMissingSalarySetup > 0
                ? td("descEmployeesMissingSalarySetup", {
                    count: payrollStats.employeesMissingSalarySetup,
                  })
                : td("descDraftPayRunsAwaitingReview")
            }
            icon={<Wallet className="size-4" />}
            tone={
              payrollStats.draftPayRuns > 0 || payrollStats.employeesMissingSalarySetup > 0
                ? "warning"
                : "muted"
            }
            href="/payroll/runs"
          />
          <StatCard
            label={td("statRecentHrActivities")}
            value={auditStats.recentActivityCount}
            description={auditStats.latestActivitySummary ?? td("descInLast7Days")}
            icon={<Activity className="size-4" />}
            tone={auditStats.recentActivityCount > 0 ? "primary" : "muted"}
            href="/company/audit-logs"
          />
        </DashboardSection>

        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            {td("sectionDepartmentHeadcount")}
          </h2>
          {stats.departmentHeadcount.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.departmentHeadcount.map((dept) => (
                <StatCard
                  key={dept.id}
                  label={dept.name}
                  value={dept.count}
                  icon={<Building className="size-4" />}
                  tone="primary"
                  href={`/employees?department=${dept.id}`}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              {td("noDepartmentsNotice")}{" "}
              <Link href="/company/departments" className="underline">
                {td("companyManagementLink")}
              </Link>
              .
            </div>
          )}
        </section>
      </div>
    </>
  );
}

// Shared between EmployeeDashboard and ManagerDashboard -- a manager is
// still a person with their own attendance/leave/documents, on top of
// whatever team-scoped stats their role adds.
async function getPersonalDashboardStats(employeeId: string) {
  const supabase = await createClient();
  const currentYear = new Date().getFullYear();
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [
    { data: today },
    { count: daysAttendedThisMonth },
    { data: leaveBalances },
    { data: leaveRequests },
    { count: myDocuments },
    { count: myExpenses },
    { count: myOpenTasks },
    { data: announcements },
    { data: companyEvents },
    { data: latestPayslip },
    { data: selfProfile },
  ] = await Promise.all([
    supabase
      .from("attendance")
      .select("*")
      .eq("employee_id", employeeId)
      .eq("date", new Date().toISOString().slice(0, 10))
      .maybeSingle<AttendanceRecord>(),
    supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .eq("employee_id", employeeId)
      .gte("date", startOfMonth.toISOString().slice(0, 10))
      .not("check_in", "is", null),
    supabase
      .from("leave_balances")
      .select("allocated_days")
      .eq("employee_id", employeeId)
      .eq("year", currentYear),
    supabase
      .from("leave_requests")
      .select("leave_type_id, start_date, days_count, status")
      .eq("employee_id", employeeId),
    supabase
      .from("employee_documents")
      .select("*", { count: "exact", head: true })
      .eq("employee_id", employeeId)
      .eq("visibility", "employee_visible"),
    supabase
      .from("expenses")
      .select("*", { count: "exact", head: true })
      .eq("employee_id", employeeId)
      .in("status", ["draft", "submitted"]),
    supabase
      .from("tasks")
      .select("*", { count: "exact", head: true })
      .eq("assignee_id", employeeId)
      .neq("status", "done"),
    supabase
      .from("announcements")
      .select("branch_id, department_id, expires_at"),
    supabase
      .from("company_events")
      .select("branch_id, department_id, event_date"),
    supabase
      .from("payslips")
      .select("net_pay, pay_runs(period_start)")
      .eq("employee_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ net_pay: number; pay_runs: { period_start: string } | null }>(),
    supabase
      .from("profiles")
      .select(
        "company_id, branch_id, department_id, shift_id, avatar_url, phone, gender, date_of_birth, nationality, address_line1, city, country, emergency_contact_name, emergency_contact_phone",
      )
      .eq("id", employeeId)
      .maybeSingle(),
  ]);

  const worked = today ? computeWorkedMinutes(today) : null;

  const totalAllocated = (leaveBalances ?? []).reduce(
    (sum, b) => sum + b.allocated_days,
    0,
  );
  const totalUsedOrPending = (leaveRequests ?? [])
    .filter((r) => new Date(r.start_date).getFullYear() === currentYear)
    .filter((r) => r.status === "approved" || r.status === "pending")
    .reduce((sum, r) => sum + r.days_count, 0);
  const leaveRemaining = totalAllocated - totalUsedOrPending;
  const pendingLeaveRequests = (leaveRequests ?? []).filter(
    (r) => r.status === "pending",
  ).length;

  const upcomingHolidays = selfProfile?.company_id
    ? await getUpcomingHolidayCount(selfProfile.company_id, {
        branch_id: selfProfile.branch_id,
        department_id: selfProfile.department_id,
      })
    : 0;

  const todayStr = new Date().toISOString().slice(0, 10);

  const [myShift, { data: myUpcomingAssignment }] = await Promise.all([
    getEffectiveShift(supabase, {
      id: employeeId,
      shift_id: selfProfile?.shift_id ?? null,
      department_id: selfProfile?.department_id ?? null,
    }),
    // The very next scheduled change, if any -- only ever populated by an
    // APPROVED shift change (employee_shift_assignments rows are only
    // ever created on approval, never on submission), so a pending,
    // not-yet-decided request can never render here as if it were active.
    supabase
      .from("employee_shift_assignments")
      .select("effective_from, shift_id, shifts(name)")
      .eq("employee_id", employeeId)
      .gt("effective_from", todayStr)
      .order("effective_from", { ascending: true })
      .limit(1)
      .maybeSingle<{ effective_from: string; shift_id: string | null; shifts: { name: string } | null }>(),
  ]);

  const myAnnouncements = (announcements ?? []).filter(
    (a) =>
      appliesToEmployee(a, {
        branch_id: selfProfile?.branch_id ?? null,
        department_id: selfProfile?.department_id ?? null,
      }) &&
      (!a.expires_at || a.expires_at >= todayStr),
  ).length;

  const in30Days = new Date();
  in30Days.setDate(in30Days.getDate() + 30);
  const in30DaysStr = in30Days.toISOString().slice(0, 10);
  const myUpcomingEvents = (companyEvents ?? []).filter(
    (e) =>
      appliesToEmployee(e, {
        branch_id: selfProfile?.branch_id ?? null,
        department_id: selfProfile?.department_id ?? null,
      }) &&
      e.event_date >= todayStr &&
      e.event_date <= in30DaysStr,
  ).length;

  const currency = selfProfile?.company_id
    ? (
        await supabase
          .from("companies")
          .select("currency")
          .eq("id", selfProfile.company_id)
          .maybeSingle()
      ).data?.currency ?? "USD"
    : "USD";

  const profileCompletionPercent = selfProfile
    ? computeProfileCompletion(selfProfile).percent
    : 0;

  const upcomingBirthdays = selfProfile?.company_id
    ? (await getUpcomingEventStats(selfProfile.company_id)).upcomingBirthdays
    : 0;

  // Renders the Check In/Check Out stat card's times in the COMPANY's
  // timezone, not the server runtime's -- otherwise this card and the
  // team-attendance table (which learned this lesson the hard way; see
  // src/lib/company/timezone.ts's companyTimeOfDay) would silently
  // disagree about the same instant for a non-UTC company.
  const companyTimezone = selfProfile?.company_id
    ? await getCompanyTimezone(supabase, selfProfile.company_id)
    : "UTC";

  return {
    today,
    worked,
    daysAttendedThisMonth: daysAttendedThisMonth ?? 0,
    leaveRemaining,
    pendingLeaveRequests,
    myDocuments: myDocuments ?? 0,
    myExpenses: myExpenses ?? 0,
    myOpenTasks: myOpenTasks ?? 0,
    myAnnouncements,
    myUpcomingEvents,
    latestPayslip,
    currency,
    upcomingHolidays,
    profileCompletionPercent,
    upcomingBirthdays,
    myShift,
    myUpcomingAssignment,
    companyTimezone,
  };
}

async function PersonalDashboardSections({
  stats,
}: {
  stats: Awaited<ReturnType<typeof getPersonalDashboardStats>>;
}) {
  const td = await getTranslations("dashboard");
  const tAttendance = await getTranslations("statusLabels.attendance");
  const {
    today,
    worked,
    daysAttendedThisMonth,
    leaveRemaining,
    pendingLeaveRequests,
    myDocuments,
    myExpenses,
    myOpenTasks,
    myAnnouncements,
    myUpcomingEvents,
    latestPayslip,
    currency,
    upcomingHolidays,
    profileCompletionPercent,
    upcomingBirthdays,
    myShift,
    myUpcomingAssignment,
    companyTimezone,
  } = stats;

  const formatAmount = (amount: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);

  const upcomingShiftName = myUpcomingAssignment
    ? (myUpcomingAssignment.shift_id ? (myUpcomingAssignment.shifts?.name ?? td("noShiftAssigned")) : td("noShiftAssigned"))
    : null;

  return (
    <>
      <DashboardSection title={td("sectionToday")}>
        <StatCard
          label={td("statTodaysAttendance")}
          value={today ? tAttendance(today.status) : td("notCheckedIn")}
          icon={<CalendarCheck className="size-4" />}
          tone={today ? "success" : "muted"}
          href="/attendance"
        />
        <StatCard
          label={td("statCheckInCheckOut")}
          value={
            today?.check_in
              ? new Date(today.check_in).toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: companyTimezone,
                })
              : "—"
          }
          description={
            today?.check_out
              ? td("descCheckedOutAt", {
                  time: new Date(today.check_out).toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: companyTimezone,
                  }),
                })
              : undefined
          }
          icon={<LogIn className="size-4" />}
          tone="primary"
          href="/attendance"
        />
        <StatCard
          label={td("statWorkingHours")}
          value={formatMinutes(worked)}
          icon={<Timer className="size-4" />}
          tone="primary"
          href="/attendance"
        />
        <StatCard
          label={td("statMyShift")}
          value={myShift ? myShift.name : td("noShiftAssigned")}
          description={
            upcomingShiftName
              ? td("descUpcomingShift", {
                  date: new Date(`${myUpcomingAssignment!.effective_from}T00:00:00`).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  }),
                  name: upcomingShiftName,
                })
              : myShift
                ? `${formatTimeOfDay(myShift.start_time)} – ${formatTimeOfDay(myShift.end_time)}`
                : undefined
          }
          icon={<Clock className="size-4" />}
          tone={myShift ? "primary" : "muted"}
          href="/attendance"
        />
      </DashboardSection>

      <DashboardSection title={td("sectionLeaveTimeOff")}>
        <StatCard
          label={td("statLeaveBalance")}
          value={leaveRemaining}
          description={td("descRemainingDaysAllTypes")}
          icon={<CalendarClock className="size-4" />}
          tone="primary"
          href="/leave"
        />
        <StatCard
          label={td("statMyLeaveRequests")}
          value={pendingLeaveRequests}
          description={td("descPendingApproval")}
          icon={<FileClock className="size-4" />}
          tone={pendingLeaveRequests > 0 ? "warning" : "muted"}
          href="/leave"
        />
        <StatCard
          label={td("statMyAttendance")}
          value={daysAttendedThisMonth}
          description={td("descDaysAttendedThisMonth")}
          icon={<BarChart3 className="size-4" />}
          tone="primary"
          href="/attendance"
        />
        <StatCard
          label={td("statUpcomingHolidays")}
          value={upcomingHolidays}
          description={td("descWithinNext30Days")}
          icon={<CalendarDays className="size-4" />}
          tone="primary"
          href="/company/holidays"
        />
      </DashboardSection>

      <DashboardSection title={td("sectionMyWork")}>
        <StatCard
          label={td("statMyPayslips")}
          value={latestPayslip ? formatAmount(latestPayslip.net_pay) : "—"}
          description={
            latestPayslip?.pay_runs
              ? td("descLatestPayslipNetPay")
              : td("descNoPayslipsYet")
          }
          icon={<FileText className="size-4" />}
          tone={latestPayslip ? "primary" : "muted"}
          href="/payslips"
        />
        <StatCard
          label={td("statMyDocuments")}
          value={myDocuments}
          icon={<ClipboardList className="size-4" />}
          tone="primary"
          href="/documents"
        />
        <StatCard
          label={td("statMyExpenses")}
          value={myExpenses}
          description={td("descDraftOrAwaitingApproval")}
          icon={<Receipt className="size-4" />}
          tone={myExpenses > 0 ? "warning" : "muted"}
          href="/expenses"
        />
        <StatCard
          label={td("statMyTasks")}
          value={myOpenTasks}
          description={td("descTodoOrInProgress")}
          icon={<ListTodo className="size-4" />}
          tone={myOpenTasks > 0 ? "warning" : "muted"}
          href="/tasks"
        />
        <StatCard
          label={td("statProfileCompletion")}
          value={`${profileCompletionPercent}%`}
          description={profileCompletionPercent < 100 ? td("descAddMissingDetails") : td("descAllSet")}
          icon={<UserCircle className="size-4" />}
          tone={profileCompletionPercent >= 100 ? "success" : "muted"}
          href="/profile"
        />
      </DashboardSection>

      <DashboardSection title={td("sectionCompany")}>
        <StatCard
          label={td("statAnnouncements")}
          value={myAnnouncements}
          description={td("descActiveForYouRightNow")}
          icon={<Megaphone className="size-4" />}
          tone={myAnnouncements > 0 ? "primary" : "muted"}
          href="/company/announcements"
        />
        <StatCard
          label={td("statCompanyEvents")}
          value={myUpcomingEvents}
          description={td("descInNext30Days")}
          icon={<PartyPopper className="size-4" />}
          tone={myUpcomingEvents > 0 ? "primary" : "muted"}
          href="/calendar"
        />
        <StatCard
          label={td("statBirthdays")}
          value={upcomingBirthdays}
          description={td("descInNext30Days")}
          icon={<Cake className="size-4" />}
          tone={upcomingBirthdays > 0 ? "primary" : "muted"}
          href="/calendar"
        />
      </DashboardSection>
    </>
  );
}

async function EmployeeDashboard({
  name,
  employeeId,
}: {
  name: string;
  employeeId: string;
}) {
  const stats = await getPersonalDashboardStats(employeeId);
  const t = await getTranslations("nav");
  const td = await getTranslations("dashboard");

  return (
    <>
      <SiteHeader title={t("/")} />
      <div className="flex flex-1 flex-col gap-8 p-6">
        <DashboardGreeting
          name={name}
          subtitle={td("subtitleEmployee")}
        />
        <PersonalDashboardSections stats={stats} />
      </div>
    </>
  );
}

// A manager's own direct reports (profiles.manager_id = managerId) --
// distinct from is_company_admin_or_hr's company-wide scope. Zeroed out
// with no queries when the manager has no reports yet, rather than firing
// four queries with an empty .in() filter.
async function getManagerTeamStats(managerId: string, companyId: string) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: reports } = await supabase
    .from("profiles")
    .select("id, employee_status")
    .eq("manager_id", managerId);

  const teamIds = (reports ?? []).map((r) => r.id);
  const activeTeamCount = (reports ?? []).filter(
    (r) => r.employee_status === "active",
  ).length;

  if (teamIds.length === 0) {
    return {
      teamSize: 0,
      activeTeamCount: 0,
      checkedInToday: 0,
      lateToday: 0,
      onLeaveToday: 0,
      pendingLeaveRequests: 0,
      absentToday: 0,
      onBreakToday: 0,
    };
  }

  const [
    { count: checkedInToday },
    { count: lateToday },
    { data: onLeaveRows },
    { count: pendingLeaveRequests },
    absentIds,
    onBreakIds,
  ] = await Promise.all([
    supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .in("employee_id", teamIds)
      .eq("date", today)
      .not("check_in", "is", null),
    supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .in("employee_id", teamIds)
      .eq("date", today)
      .eq("status", "late"),
    supabase
      .from("leave_requests")
      .select("employee_id")
      .in("employee_id", teamIds)
      .eq("status", "approved")
      .lte("start_date", today)
      .gte("end_date", today),
    supabase
      .from("leave_requests")
      .select("*", { count: "exact", head: true })
      .in("employee_id", teamIds)
      .eq("status", "pending"),
    // Company-wide absent/on-break sets, intersected with this manager's
    // own team below -- same shared definition the dashboard's company-
    // wide cards and the Team Attendance drill-down both use, just
    // scoped down here rather than recomputed with different logic.
    getAbsentEmployeeIds(companyId),
    getOnBreakEmployeeIds(companyId),
  ]);
  const teamIdSet = new Set(teamIds);

  return {
    teamSize: teamIds.length,
    activeTeamCount,
    absentToday: [...absentIds].filter((id) => teamIdSet.has(id)).length,
    onBreakToday: [...onBreakIds].filter((id) => teamIdSet.has(id)).length,
    checkedInToday: checkedInToday ?? 0,
    lateToday: lateToday ?? 0,
    onLeaveToday: new Set((onLeaveRows ?? []).map((r) => r.employee_id)).size,
    pendingLeaveRequests: pendingLeaveRequests ?? 0,
  };
}

async function ManagerDashboard({
  name,
  managerId,
  companyId,
}: {
  name: string;
  managerId: string;
  companyId: string;
}) {
  const [personalStats, teamStats] = await Promise.all([
    getPersonalDashboardStats(managerId),
    getManagerTeamStats(managerId, companyId),
  ]);
  const t = await getTranslations("nav");
  const td = await getTranslations("dashboard");

  return (
    <>
      <SiteHeader title={t("/")} />
      <div className="flex flex-1 flex-col gap-8 p-6">
        <DashboardGreeting
          name={name}
          subtitle={td("subtitleManager")}
        />

        {teamStats.teamSize === 0 ? (
          <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {td("noTeamNotice")}
          </div>
        ) : (
          <>
            <DashboardSection title={td("sectionMyTeam")}>
              <StatCard
                label={td("statTeamMembers")}
                value={teamStats.teamSize}
                icon={<Users className="size-4" />}
                tone="primary"
                href="/attendance/team"
              />
              <StatCard
                label={td("statCheckedInToday")}
                value={teamStats.checkedInToday}
                icon={<CalendarCheck className="size-4" />}
                tone="success"
                description={td("descOutOfActive", { count: teamStats.activeTeamCount })}
                href="/attendance/team"
              />
              <StatCard
                label={td("statOnLeaveToday")}
                value={teamStats.onLeaveToday}
                icon={<CalendarClock className="size-4" />}
                tone={teamStats.onLeaveToday > 0 ? "primary" : "muted"}
                href="/leave/team"
              />
              <StatCard
                label={td("statLateToday")}
                value={teamStats.lateToday}
                icon={<Clock className="size-4" />}
                tone={teamStats.lateToday > 0 ? "warning" : "muted"}
                href="/attendance/team"
              />
              <StatCard
                label={td("statEmployeesAbsentToday")}
                value={teamStats.absentToday}
                icon={<CalendarX className="size-4" />}
                tone={teamStats.absentToday > 0 ? "warning" : "muted"}
                href="/attendance/team?filter=absent"
              />
              <StatCard
                label={td("statEmployeesOnBreak")}
                value={teamStats.onBreakToday}
                icon={<Coffee className="size-4" />}
                tone={teamStats.onBreakToday > 0 ? "primary" : "muted"}
                href="/attendance/team?filter=on_break"
              />
            </DashboardSection>

            <DashboardSection title={td("sectionNeedsAttention")}>
              <StatCard
                label={td("statPendingLeaveRequests")}
                value={teamStats.pendingLeaveRequests}
                icon={<FileClock className="size-4" />}
                tone={teamStats.pendingLeaveRequests > 0 ? "warning" : "muted"}
                href="/leave/team"
              />
            </DashboardSection>
          </>
        )}

        <PersonalDashboardSections stats={personalStats} />
      </div>
    </>
  );
}
