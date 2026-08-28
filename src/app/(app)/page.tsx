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

import { StatCard } from "@/components/dashboard/stat-card";
import { SiteHeader } from "@/components/site-header";
import { appliesToEmployee } from "@/lib/holidays/resolve-holidays";
import { computeProfileCompletion } from "@/lib/profile/completion";
import {
  getAbsentTodayCount,
  getCompanyHeadcountStats,
  getEmployeeTurnoverStats,
  getExpenseStats,
  getExpiringDocumentStats,
  getApprovalStats,
  getGoalStats,
  getLeaveStats,
  getOffboardingStats,
  getPayrollStats,
  getRecentAuditActivity,
  getTimeTrackingStats,
  getPlatformStats,
  getTodayAttendanceStats,
  getUpcomingEventStats,
  getUpcomingHolidayCount,
} from "@/lib/dashboard/queries";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import {
  ATTENDANCE_STATUS_LABELS,
  computeWorkedMinutes,
  formatMinutes,
  type AttendanceRecord,
} from "@/lib/types/attendance";

async function greeting() {
  const t = await getTranslations("dashboard");
  const hour = new Date().getHours();
  if (hour < 12) return t("goodMorning");
  if (hour < 18) return t("goodAfternoon");
  return t("goodEvening");
}

async function DashboardGreeting({
  name,
  subtitle,
}: {
  name: string;
  subtitle: string;
}) {
  const greetingText = await greeting();
  return (
    <div>
      <h1 className="text-2xl font-semibold">
        {greetingText}, {name.split(" ")[0]}
      </h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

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
    return <ManagerDashboard name={displayName} managerId={profile.id} />;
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
          Super admins operate above any single company, so the company-scoped
          HR dashboard doesn&apos;t apply here. The full Super Admin Panel
          (companies, subscriptions, billing) is Module 43 — for now, here are
          the platform totals.
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Companies"
            value={stats.companyCount}
            icon={Building2}
            tone="primary"
            href="/super-admin/companies"
          />
          <StatCard
            label="Total users"
            value={stats.userCount}
            icon={Users}
            tone="success"
            href="/super-admin/users"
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

        <DashboardSection title="Workforce">
          <StatCard
            label="Total employees"
            value={stats.totalEmployees}
            icon={Users}
            tone="primary"
            href="/employees"
          />
          <StatCard
            label="Active employees"
            value={stats.activeEmployees}
            icon={UserCheck}
            tone="success"
            href="/employees?status=active"
          />
          <StatCard
            label="New employees this month"
            value={stats.newThisMonth}
            icon={UserPlus}
            tone="primary"
            description="By joining date"
            href="/employees"
          />
          <StatCard
            label="Offboarding requests"
            value={offboardingStats.pendingRequests}
            description={
              offboardingStats.activeCases > 0
                ? `${offboardingStats.activeCases} case${offboardingStats.activeCases === 1 ? "" : "s"} in progress`
                : "Awaiting your review"
            }
            icon={TrendingDown}
            tone={offboardingStats.pendingRequests > 0 ? "warning" : "muted"}
            href="/offboarding/team"
          />
          <StatCard
            label="Employee turnover"
            value={`${turnoverStats.turnoverRate}%`}
            description={`${turnoverStats.separationsLast12Months} separation${turnoverStats.separationsLast12Months === 1 ? "" : "s"} in the last 12 months`}
            icon={Percent}
            tone={turnoverStats.turnoverRate > 0 ? "primary" : "muted"}
            href="/offboarding/team"
          />
        </DashboardSection>

        <DashboardSection title="Today">
          <StatCard
            label="Today's attendance"
            value={attendanceStats.checkedInToday}
            icon={CalendarCheck}
            tone="success"
            description={`Out of ${stats.activeEmployees} active employees`}
            href="/attendance/team"
          />
          <StatCard
            label="Employees on leave today"
            value={leaveStats.onLeaveToday}
            icon={CalendarClock}
            tone={leaveStats.onLeaveToday > 0 ? "primary" : "muted"}
            href="/leave/team"
          />
          <StatCard
            label="Employees absent today"
            value={absentStats.absentToday}
            icon={CalendarX}
            tone={absentStats.absentToday > 0 ? "warning" : "muted"}
            href="/attendance/team"
          />
          <StatCard
            label="Employees working remotely"
            value={attendanceStats.workingRemotely}
            icon={Home}
            tone="primary"
            href="/attendance/team"
          />
          <StatCard
            label="Late employees"
            value={attendanceStats.lateToday}
            icon={Clock}
            tone={attendanceStats.lateToday > 0 ? "warning" : "muted"}
            description="Checked in after their shift's grace period"
            href="/attendance/team"
          />
        </DashboardSection>

        <DashboardSection title="Needs your attention">
          <StatCard
            label="Pending leave requests"
            value={leaveStats.pendingLeaveRequests}
            icon={FileClock}
            tone={leaveStats.pendingLeaveRequests > 0 ? "warning" : "muted"}
            href="/leave/team"
          />
          <StatCard
            label="Pending expense claims"
            value={expenseStats.pendingExpenseClaims}
            icon={Receipt}
            tone={expenseStats.pendingExpenseClaims > 0 ? "warning" : "muted"}
            href="/expenses/team"
          />
          <StatCard
            label="Pending timesheets"
            value={timeTrackingStats.pendingTimeEntries}
            description="Awaiting your review"
            icon={ClipboardList}
            tone={timeTrackingStats.pendingTimeEntries > 0 ? "warning" : "muted"}
            href="/time-entries/review"
          />
          <StatCard
            label="Pending approvals"
            value={approvalStats.pendingApprovals}
            description="Across Leave, Expenses, Offboarding, Time Entries"
            icon={ClipboardCheck}
            tone={approvalStats.pendingApprovals > 0 ? "warning" : "muted"}
            href="/approvals"
          />
          <StatCard
            label="Contracts expiring soon"
            value={documentStats.contractsExpiringSoon}
            icon={FileWarning}
            tone={documentStats.contractsExpiringSoon > 0 ? "warning" : "muted"}
            description="Within the next 30 days"
            href="/company/documents?expiring=1&type=employment_contract"
          />
          <StatCard
            label="Documents expiring soon"
            value={documentStats.documentsExpiringSoon}
            icon={FileX}
            tone={documentStats.documentsExpiringSoon > 0 ? "warning" : "muted"}
            description="Within the next 30 days"
            href="/company/documents?expiring=1"
          />
          <StatCard
            label="Probation ending soon"
            value={eventStats.probationEndingSoon}
            icon={Timer}
            tone={eventStats.probationEndingSoon > 0 ? "warning" : "muted"}
            description="Within the next 30 days"
            href="/employees?status=probation"
          />
          <StatCard
            label="Overdue goals"
            value={goalStats.overdueGoals}
            icon={Target}
            tone={goalStats.overdueGoals > 0 ? "warning" : "muted"}
            href="/goals/team"
          />
        </DashboardSection>

        <DashboardSection title="Upcoming">
          <StatCard
            label="Upcoming holidays"
            value={upcomingHolidays}
            description="Within the next 30 days"
            icon={CalendarDays}
            tone="primary"
            href="/company/holidays"
          />
          <StatCard
            label="Upcoming birthdays"
            value={eventStats.upcomingBirthdays}
            icon={Cake}
            tone="primary"
            description="Within the next 30 days"
            href="/employees"
          />
          <StatCard
            label="Upcoming work anniversaries"
            value={eventStats.upcomingWorkAnniversaries}
            icon={PartyPopper}
            tone="primary"
            description="Within the next 30 days"
            href="/employees"
          />
        </DashboardSection>

        <DashboardSection title="Finance & reports">
          <StatCard
            label="Payroll summary"
            value={payrollStats.draftPayRuns}
            description={
              payrollStats.employeesMissingSalarySetup > 0
                ? `${payrollStats.employeesMissingSalarySetup} employee${payrollStats.employeesMissingSalarySetup === 1 ? "" : "s"} missing salary setup`
                : "Draft pay runs awaiting review"
            }
            icon={Wallet}
            tone={
              payrollStats.draftPayRuns > 0 || payrollStats.employeesMissingSalarySetup > 0
                ? "warning"
                : "muted"
            }
            href="/payroll/runs"
          />
          <StatCard
            label="Recent HR activities"
            value={auditStats.recentActivityCount}
            description={auditStats.latestActivitySummary ?? "In the last 7 days"}
            icon={Activity}
            tone={auditStats.recentActivityCount > 0 ? "primary" : "muted"}
            href="/company/audit-logs"
          />
        </DashboardSection>

        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Department headcount
          </h2>
          {stats.departmentHeadcount.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.departmentHeadcount.map((dept) => (
                <StatCard
                  key={dept.id}
                  label={dept.name}
                  value={dept.count}
                  icon={Building}
                  tone="primary"
                  href={`/employees?department=${dept.id}`}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              No departments yet — set these up in{" "}
              <Link href="/company/departments" className="underline">
                Company Management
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
        "company_id, branch_id, department_id, avatar_url, phone, gender, date_of_birth, nationality, address_line1, city, country, emergency_contact_name, emergency_contact_phone",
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
  };
}

function PersonalDashboardSections({
  stats,
}: {
  stats: Awaited<ReturnType<typeof getPersonalDashboardStats>>;
}) {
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
  } = stats;

  const formatAmount = (amount: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);

  return (
    <>
      <DashboardSection title="Today">
        <StatCard
          label="Today's attendance"
          value={today ? ATTENDANCE_STATUS_LABELS[today.status] : "Not checked in"}
          icon={CalendarCheck}
          tone={today ? "success" : "muted"}
          href="/attendance"
        />
        <StatCard
          label="Check-in / check-out"
          value={
            today?.check_in
              ? new Date(today.check_in).toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "—"
          }
          description={
            today?.check_out
              ? `Checked out ${new Date(today.check_out).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
              : undefined
          }
          icon={LogIn}
          tone="primary"
          href="/attendance"
        />
        <StatCard
          label="Working hours"
          value={formatMinutes(worked)}
          icon={Timer}
          tone="primary"
          href="/attendance"
        />
      </DashboardSection>

      <DashboardSection title="Leave & time off">
        <StatCard
          label="Leave balance"
          value={leaveRemaining}
          description="Remaining days across all leave types"
          icon={CalendarClock}
          tone="primary"
          href="/leave"
        />
        <StatCard
          label="My leave requests"
          value={pendingLeaveRequests}
          description="Pending approval"
          icon={FileClock}
          tone={pendingLeaveRequests > 0 ? "warning" : "muted"}
          href="/leave"
        />
        <StatCard
          label="My attendance"
          value={daysAttendedThisMonth}
          description="Days attended this month"
          icon={BarChart3}
          tone="primary"
          href="/attendance"
        />
        <StatCard
          label="Upcoming holidays"
          value={upcomingHolidays}
          description="Within the next 30 days"
          icon={CalendarDays}
          tone="primary"
          href="/company/holidays"
        />
      </DashboardSection>

      <DashboardSection title="My work">
        <StatCard
          label="My payslips"
          value={latestPayslip ? formatAmount(latestPayslip.net_pay) : "—"}
          description={
            latestPayslip?.pay_runs
              ? `Latest payslip, net pay`
              : "No payslips yet"
          }
          icon={FileText}
          tone={latestPayslip ? "primary" : "muted"}
          href="/payslips"
        />
        <StatCard
          label="My documents"
          value={myDocuments}
          icon={ClipboardList}
          tone="primary"
          href="/documents"
        />
        <StatCard
          label="My expenses"
          value={myExpenses}
          description="Draft or awaiting approval"
          icon={Receipt}
          tone={myExpenses > 0 ? "warning" : "muted"}
          href="/expenses"
        />
        <StatCard
          label="My tasks"
          value={myOpenTasks}
          description="To do or in progress"
          icon={ListTodo}
          tone={myOpenTasks > 0 ? "warning" : "muted"}
          href="/tasks"
        />
        <StatCard
          label="Profile completion"
          value={`${profileCompletionPercent}%`}
          description={profileCompletionPercent < 100 ? "Add the missing details" : "All set"}
          icon={UserCircle}
          tone={profileCompletionPercent >= 100 ? "success" : "muted"}
          href="/profile"
        />
      </DashboardSection>

      <DashboardSection title="Company">
        <StatCard
          label="Announcements"
          value={myAnnouncements}
          description="Active for you right now"
          icon={Megaphone}
          tone={myAnnouncements > 0 ? "primary" : "muted"}
          href="/company/announcements"
        />
        <StatCard
          label="Company events"
          value={myUpcomingEvents}
          description="In the next 30 days"
          icon={PartyPopper}
          tone={myUpcomingEvents > 0 ? "primary" : "muted"}
          href="/calendar"
        />
        <StatCard
          label="Birthdays"
          value={upcomingBirthdays}
          description="In the next 30 days"
          icon={Cake}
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
async function getManagerTeamStats(managerId: string) {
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
    };
  }

  const [
    { count: checkedInToday },
    { count: lateToday },
    { data: onLeaveRows },
    { count: pendingLeaveRequests },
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
  ]);

  return {
    teamSize: teamIds.length,
    activeTeamCount,
    checkedInToday: checkedInToday ?? 0,
    lateToday: lateToday ?? 0,
    onLeaveToday: new Set((onLeaveRows ?? []).map((r) => r.employee_id)).size,
    pendingLeaveRequests: pendingLeaveRequests ?? 0,
  };
}

async function ManagerDashboard({
  name,
  managerId,
}: {
  name: string;
  managerId: string;
}) {
  const [personalStats, teamStats] = await Promise.all([
    getPersonalDashboardStats(managerId),
    getManagerTeamStats(managerId),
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
            No one reports to you yet — once employees are assigned you as
            their manager, your team&apos;s attendance and leave will show up
            here.
          </div>
        ) : (
          <>
            <DashboardSection title="My Team">
              <StatCard
                label="Team members"
                value={teamStats.teamSize}
                icon={Users}
                tone="primary"
                href="/attendance/team"
              />
              <StatCard
                label="Checked in today"
                value={teamStats.checkedInToday}
                icon={CalendarCheck}
                tone="success"
                description={`Out of ${teamStats.activeTeamCount} active`}
                href="/attendance/team"
              />
              <StatCard
                label="On leave today"
                value={teamStats.onLeaveToday}
                icon={CalendarClock}
                tone={teamStats.onLeaveToday > 0 ? "primary" : "muted"}
                href="/leave/team"
              />
              <StatCard
                label="Late today"
                value={teamStats.lateToday}
                icon={Clock}
                tone={teamStats.lateToday > 0 ? "warning" : "muted"}
                href="/attendance/team"
              />
            </DashboardSection>

            <DashboardSection title="Needs your attention">
              <StatCard
                label="Pending leave requests"
                value={teamStats.pendingLeaveRequests}
                icon={FileClock}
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
