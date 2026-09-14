"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import {
  Activity,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Briefcase,
  Building,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Clock,
  ClipboardCheck,
  Coins,
  Contact,
  DoorOpen,
  FileText,
  FolderKanban,
  GraduationCap,
  HandCoins,
  HeartPulse,
  IdCard,
  Inbox,
  Laptop,
  LayoutDashboard,
  Library,
  LifeBuoy,
  ListChecks,
  ListTodo,
  Megaphone,
  Network,
  Receipt,
  ScrollText,
  Settings,
  Share2,
  ShieldCheck,
  Star,
  Target,
  Timer,
  UserPlus,
  UserRound,
  Users,
  Users2,
  Wallet,
  Workflow,
} from "lucide-react"

import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import type { Profile } from "@/lib/supabase/get-profile"

// Each module keeps one consistent accent color for its icon, reused
// everywhere that module shows up (e.g. "Attendance" is always teal,
// whether it's "My Attendance" or "Team Attendance"). Blue is reserved for
// the brand/core-entity items (Dashboard, Company, Companies) so it isn't
// diluted by reuse everywhere. Success/warning/destructive hues (green,
// amber, red) are deliberately not reused here since those already carry
// status meaning elsewhere in the UI.
const BRAND = "text-primary"
const ATTENDANCE = "text-teal-600 dark:text-teal-400"
const LEAVE = "text-violet-600 dark:text-violet-400"
const PEOPLE = "text-indigo-600 dark:text-indigo-400"
const BRANCHES = "text-cyan-600 dark:text-cyan-400"
const DEPARTMENTS = "text-fuchsia-600 dark:text-fuchsia-400"
const SHIFTS = "text-orange-600 dark:text-orange-400"
const DOCUMENTS = "text-sky-600 dark:text-sky-400"
const HOLIDAYS = "text-rose-600 dark:text-rose-400"
const EXPENSES = "text-lime-600 dark:text-lime-400"
const PAYROLL = "text-emerald-600 dark:text-emerald-400"
const TASKS = "text-amber-600 dark:text-amber-400"
const ANNOUNCEMENTS = "text-red-600 dark:text-red-400"
const OFFBOARDING = "text-slate-600 dark:text-slate-400"
const CALENDAR = "text-blue-600 dark:text-blue-400"
const TIME_TRACKING = "text-purple-600 dark:text-purple-400"
const APPROVALS = "text-yellow-600 dark:text-yellow-400"
const MY_PROFILE = "text-pink-600 dark:text-pink-400"
const AUDIT_LOGS = "text-stone-600 dark:text-stone-400"
const GOALS = "text-green-600 dark:text-green-400"
const PERFORMANCE = "text-gray-600 dark:text-gray-400"
const ONBOARDING = "text-zinc-600 dark:text-zinc-400"
const RECRUITMENT = "text-neutral-600 dark:text-neutral-400"
// Every Tailwind hue above is already claimed by another module -- reused
// from ONBOARDING since Onboarding's own nav entry lives in TEAM_NAV, so
// this never renders alongside it in the same group (COMPANY_NAV/PERSONAL_NAV).
const ASSETS = ONBOARDING
// Same reasoning -- reused from RECRUITMENT since its nav entries live in
// their own separate group, never alongside COMPANY_NAV/PERSONAL_NAV.
const POLICIES = RECRUITMENT
// Same reasoning -- reused from PEOPLE since EMPLOYEES_NAV (Employee
// Directory) never renders in the same group as PERSONAL_NAV.
const DIRECTORY = PEOPLE
// Same reasoning -- reused from APPROVALS since its own nav entry lives
// in TEAM_NAV, never alongside PERSONAL_NAV or EMPLOYEE_REQUESTS_NAV.
const EMPLOYEE_REQUESTS = APPROVALS
// Same reasoning -- reused from SHIFTS since its own nav entry lives in
// COMPANY_NAV, never alongside PERSONAL_NAV or HELPDESK_NAV.
const HELPDESK = SHIFTS
// Same reasoning -- reused from AUDIT_LOGS since its own nav entry lives
// in COMPANY_NAV, never alongside PERSONAL_NAV.
const NOTIFICATIONS = AUDIT_LOGS
// Same reasoning -- reused from BRANCHES since its own nav entry lives in
// COMPANY_NAV only, never alongside the Dashboard/PERSONAL_NAV group where
// "Projects" renders.
const PROJECTS = BRANCHES
// Benefits is the first module to need entries in both the Dashboard/
// PERSONAL_NAV box AND the COMPANY_NAV box (like Assets/Policies), but by
// now every hue is already claimed by something else in at least one of
// those two boxes -- fuchsia (DEPARTMENTS) is the only one still free in
// PERSONAL_NAV, and teal (ATTENDANCE) is free in COMPANY_NAV, so unlike
// every other module here this one can't reuse a single color across both
// of its own entries without a same-box collision.
const BENEFITS = DEPARTMENTS
const COMPANY_BENEFITS = ATTENDANCE
// Every one of the 22 standard Tailwind hues (plus BRAND) is now used
// somewhere in the Dashboard/PERSONAL_NAV box -- there is no hue left that
// isn't already there, so "My Referrals" can't avoid a same-box repeat no
// matter which color it picks. Reusing RECRUITMENT here is the least
// arbitrary choice: Referrals is a direct front door into Recruitment
// (Module 18), and RECRUITMENT already sits in that box once via
// POLICIES' reuse, so this is a second-order reuse rather than a fresh
// unrelated collision.
const REFERRALS = RECRUITMENT
// Same palette-exhaustion situation as Referrals -- PERSONAL_NAV has no
// free hue left. Reusing PERFORMANCE here since Skills & Certifications is
// a professional-growth record, the same category as Performance Reviews/
// Goals, so the repeat isn't an arbitrary one.
const SKILLS_CERTIFICATIONS = PERFORMANCE
// COMPANY_NAV still has room -- indigo (PEOPLE) isn't used there yet (its
// other appearances are EMPLOYEES_NAV/SUPER_ADMIN_NAV/PERSONAL_NAV's
// DIRECTORY reuse, none of them COMPANY_NAV), so this is a genuine
// same-box-safe reuse rather than a forced repeat.
const COMPANY_SKILLS_CERTIFICATIONS = PEOPLE
// Same palette-exhaustion situation again for PERSONAL_NAV. Reusing GOALS
// here since Training and Goals are both employee-development records --
// a closer semantic pairing than repeating PERFORMANCE a second time.
const TRAINING = GOALS
// COMPANY_NAV still has room -- amber (TASKS) isn't used there yet (its
// other appearances are PERSONAL_NAV/TEAM_NAV), so this is a genuine
// same-box-safe reuse.
const COMPANY_TRAINING = TASKS
// COMPANY_NAV still has room -- rose (HOLIDAYS) isn't used there yet (its
// only other appearance is PERSONAL_NAV), so this is a genuine
// same-box-safe reuse for Company Property (admin/hr-only, no
// PERSONAL_NAV entry needed since there's no employee-facing use case).
const COMPANY_PROPERTY = HOLIDAYS
// Same palette-exhaustion situation for PERSONAL_NAV. Reusing POLICIES here
// since formal company documents and policies are the closest semantic
// neighbors already in that box.
const DOCUMENT_LIBRARY = POLICIES
// COMPANY_NAV still has room -- blue (CALENDAR) isn't used there yet (its
// only other appearance is PERSONAL_NAV), so this is a genuine
// same-box-safe reuse.
const COMPANY_DOCUMENT_LIBRARY = CALENDAR
// Reports & Analytics gets its own single-item box (like PAYROLL_NAV/
// TIME_TRACKING_NAV) rather than folding into COMPANY_NAV, since it's a
// read-only analytics tool over data from every other module, not a
// settings list. A single-item box can't collide with anything else in
// itself, so color choice is free -- reusing AUDIT_LOGS (stone) since
// Reports and Audit Logs are the same category of oversight tool.
const REPORTS = AUDIT_LOGS
// COMPANY_NAV still has room -- slate (OFFBOARDING) isn't used there yet
// (Offboarding's own entries live in PERSONAL_NAV/TEAM_NAV), so this is a
// genuine same-box-safe reuse for Roles & Permissions, a governance/
// oversight page in the same spirit as Audit Logs.
const ROLES_PERMISSIONS = OFFBOARDING
// Settings gets its own single-item box, same reasoning as REPORTS_NAV --
// a single-item box can't collide with anything in itself, so reusing
// AUDIT_LOGS (stone) again here is fine; Settings, Reports, and Audit Logs
// are all the same category of admin meta-tool.
const SETTINGS = AUDIT_LOGS

const DASHBOARD_NAV = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, color: BRAND },
]

const BILLING_NAV = [
  { title: "Billing", url: "/billing", icon: Wallet, color: BRAND },
]

// A super_admin profile can never have a company_id (enforced by a DB
// constraint -- they operate above any single company), and every one of
// these pages redirects to "/" without one. So unlike every other nav
// group here, this one is hidden FOR a role rather than shown for one --
// otherwise a super admin sees four sidebar links that just bounce them
// back to the dashboard.
const PERSONAL_NAV = [
  { title: "Notifications", url: "/notifications", icon: Bell, color: NOTIFICATIONS },
  { title: "My Profile", url: "/profile", icon: IdCard, color: MY_PROFILE },
  { title: "My Attendance", url: "/attendance", icon: CalendarClock, color: ATTENDANCE },
  { title: "My Leave", url: "/leave", icon: CalendarDays, color: LEAVE },
  { title: "My Documents", url: "/documents", icon: FileText, color: DOCUMENTS },
  { title: "My Expenses", url: "/expenses", icon: Receipt, color: EXPENSES },
  { title: "My Payslips", url: "/payslips", icon: Banknote, color: PAYROLL },
  { title: "My Benefits", url: "/benefits", icon: HeartPulse, color: BENEFITS },
  { title: "My Referrals", url: "/referrals", icon: Share2, color: REFERRALS },
  { title: "Skills & Certifications", url: "/skills-certifications", icon: GraduationCap, color: SKILLS_CERTIFICATIONS },
  { title: "My Training", url: "/training", icon: BookOpen, color: TRAINING },
  { title: "Document Library", url: "/document-library", icon: Library, color: DOCUMENT_LIBRARY },
  { title: "My Tasks", url: "/tasks", icon: ListTodo, color: TASKS },
  { title: "My Goals", url: "/goals", icon: Target, color: GOALS },
  { title: "My Performance Reviews", url: "/reviews", icon: Star, color: PERFORMANCE },
  { title: "My Time Entries", url: "/time-entries", icon: Timer, color: TIME_TRACKING },
  { title: "Projects", url: "/projects", icon: FolderKanban, color: PROJECTS },
  { title: "My Requests", url: "/requests", icon: Inbox, color: EMPLOYEE_REQUESTS },
  { title: "Helpdesk", url: "/helpdesk", icon: LifeBuoy, color: HELPDESK },
  { title: "My Assets", url: "/assets", icon: Laptop, color: ASSETS },
  { title: "Policies", url: "/policies", icon: ScrollText, color: POLICIES },
  { title: "Company Directory", url: "/directory", icon: Contact, color: DIRECTORY },
  { title: "Announcements", url: "/company/announcements", icon: Megaphone, color: ANNOUNCEMENTS },
  { title: "Holidays", url: "/company/holidays", icon: CalendarOff, color: HOLIDAYS },
  { title: "Offboarding", url: "/offboarding", icon: DoorOpen, color: OFFBOARDING },
  { title: "Calendar", url: "/calendar", icon: Calendar, color: CALENDAR },
]

const COMPANY_NAV = [
  { title: "Company Profile", url: "/company/profile", icon: Building2, color: BRAND },
  { title: "Branches", url: "/company/branches", icon: Building, color: BRANCHES },
  { title: "Departments", url: "/company/departments", icon: Network, color: DEPARTMENTS },
  { title: "Shifts", url: "/company/shifts", icon: Clock, color: SHIFTS },
  { title: "Leave Types", url: "/company/leave-types", icon: CalendarDays, color: LEAVE },
  { title: "Expense Categories", url: "/company/expense-categories", icon: Receipt, color: EXPENSES },
  { title: "Salary Components", url: "/company/salary-components", icon: Coins, color: PAYROLL },
  { title: "Company Benefits", url: "/company/benefits", icon: HeartPulse, color: COMPANY_BENEFITS },
  { title: "Skills & Certifications", url: "/company/skills-certifications", icon: GraduationCap, color: COMPANY_SKILLS_CERTIFICATIONS },
  { title: "Employee Training", url: "/company/training", icon: BookOpen, color: COMPANY_TRAINING },
  { title: "Company Property", url: "/company/property", icon: Boxes, color: COMPANY_PROPERTY },
  { title: "Document Library", url: "/company/document-library", icon: Library, color: COMPANY_DOCUMENT_LIBRARY },
  { title: "Company Documents", url: "/company/documents", icon: FileText, color: DOCUMENTS },
  { title: "Company Assets", url: "/company/assets", icon: Laptop, color: ASSETS },
  { title: "Company Policies", url: "/company/policies", icon: ScrollText, color: POLICIES },
  { title: "Approval Chains", url: "/company/approval-chains", icon: Workflow, color: APPROVALS },
  { title: "Roles & Permissions", url: "/company/roles-permissions", icon: ShieldCheck, color: ROLES_PERMISSIONS },
  { title: "Audit Logs", url: "/company/audit-logs", icon: Activity, color: AUDIT_LOGS },
]

// Payroll processing is admin/HR-only -- there's no manager-of-record review
// step like Leave/Expenses have, so this doesn't belong in TEAM_NAV, and it's
// a transactional workflow (not a settings list) so it gets its own group
// rather than folding into COMPANY_NAV.
const PAYROLL_NAV = [
  { title: "Salary Structures", url: "/payroll/salary-structures", icon: Wallet, color: PAYROLL },
  { title: "Pay Runs", url: "/payroll/runs", icon: Banknote, color: PAYROLL },
  { title: "Loans & Advances", url: "/payroll/loans", icon: HandCoins, color: PAYROLL },
]

// Same reasoning as PAYROLL_NAV -- review is admin/HR-only with no
// manager-of-record step, so it doesn't belong in TEAM_NAV, and it's a
// review queue rather than a settings list, so it doesn't belong in
// COMPANY_NAV either.
const TIME_TRACKING_NAV = [
  { title: "Review Time Entries", url: "/time-entries/review", icon: ClipboardCheck, color: TIME_TRACKING },
]

// Same reasoning as PAYROLL_NAV/TIME_TRACKING_NAV -- admin/HR-only with no
// manager-of-record step, and a review queue rather than a settings list,
// so it gets its own group.
const EMPLOYEE_REQUESTS_NAV = [
  { title: "Review Requests", url: "/requests/review", icon: Inbox, color: EMPLOYEE_REQUESTS },
]

// Same reasoning as PAYROLL_NAV/TIME_TRACKING_NAV -- admin/HR-only with no
// manager-of-record step, and a review queue rather than a settings list,
// so it gets its own group.
const HELPDESK_NAV = [
  { title: "Review Tickets", url: "/helpdesk/review", icon: LifeBuoy, color: HELPDESK },
]

// Same reasoning as PAYROLL_NAV/TIME_TRACKING_NAV/HELPDESK_NAV -- admin/HR-
// only with no manager-of-record step, and a review queue rather than a
// settings list, so it gets its own group. Safe to reuse COMPANY_BENEFITS
// here too -- this group never renders alongside COMPANY_NAV, the only
// other place that color appears.
const BENEFIT_CLAIMS_NAV = [
  { title: "Review Benefit Claims", url: "/benefits/review", icon: HeartPulse, color: COMPANY_BENEFITS },
]

// Same reasoning as PAYROLL_NAV/TIME_TRACKING_NAV -- admin/HR-only with no
// manager-of-record step, and a transactional pipeline rather than a
// settings list, so it gets its own group.
const RECRUITMENT_NAV = [
  { title: "Job Positions", url: "/recruitment/positions", icon: Briefcase, color: RECRUITMENT },
  { title: "Candidates", url: "/recruitment/candidates", icon: Users2, color: RECRUITMENT },
  { title: "Referrals", url: "/recruitment/referrals", icon: Share2, color: RECRUITMENT },
]

const EMPLOYEES_NAV = [
  { title: "Employee Directory", url: "/employees", icon: UserRound, color: PEOPLE },
]

// Admin/HR-only read-only analytics over data from every other module --
// its own group rather than TEAM_NAV (not a supervisory tool) or
// COMPANY_NAV (not a settings list).
const REPORTS_NAV = [
  { title: "Reports & Analytics", url: "/reports", icon: BarChart3, color: REPORTS },
]

// The unified Settings hub (Module 45) -- a landing page that links out to
// every other settings surface (Company, HR, Payroll, Notifications,
// Security & Access), including several that also have their own COMPANY_NAV
// entry. That duplication is deliberate, matching the spec's own nav tree.
const SETTINGS_NAV = [
  { title: "Settings", url: "/company/settings", icon: Settings, color: SETTINGS },
]

// Shown to company_admin/hr (whole company) and manager (their own reports
// only, enforced server-side) alike -- these are supervisory tools, not
// full org-management ones, so they don't belong in EMPLOYEES_NAV.
const TEAM_NAV = [
  { title: "Team Attendance", url: "/attendance/team", icon: CalendarClock, color: ATTENDANCE },
  { title: "Shift Requests", url: "/shift-requests", icon: CalendarClock, color: ATTENDANCE },
  { title: "Leave Approvals", url: "/leave/team", icon: CalendarCheck, color: LEAVE },
  { title: "Expense Approvals", url: "/expenses/team", icon: Receipt, color: EXPENSES },
  { title: "Team Tasks", url: "/tasks/team", icon: ListTodo, color: TASKS },
  { title: "Team Goals", url: "/goals/team", icon: Target, color: GOALS },
  { title: "Performance Reviews", url: "/reviews/team", icon: Star, color: PERFORMANCE },
  { title: "Onboarding", url: "/onboarding", icon: UserPlus, color: ONBOARDING },
  { title: "Offboarding", url: "/offboarding/team", icon: DoorOpen, color: OFFBOARDING },
  { title: "Approvals", url: "/approvals", icon: ListChecks, color: APPROVALS },
]

const SUPER_ADMIN_NAV = [
  { title: "Companies", url: "/super-admin/companies", icon: Building2, color: BRAND },
  { title: "Users", url: "/super-admin/users", icon: Users, color: PEOPLE },
  { title: "Inquiries", url: "/super-admin/inquiries", icon: Inbox, color: HELPDESK },
]

export function AppSidebar({
  profile,
  subscriptionLocked,
}: {
  profile: Profile
  subscriptionLocked?: boolean
}) {
  const pathname = usePathname()
  const t = useTranslations("nav")
  const tGroup = useTranslations("navGroups")

  // While a company's subscription is paused, company_admin/hr are
  // redirected to /billing for every other route -- a full nav here would
  // just be a page of dead links that all bounce back. Strip it down to
  // the one place they can actually go.
  const showCompanyNav =
    !subscriptionLocked && (profile.role === "company_admin" || profile.role === "hr")
  const showSuperAdminNav = !subscriptionLocked && profile.role === "super_admin"
  const showPersonalNav = !subscriptionLocked && profile.role !== "super_admin"
  const showTeamNav =
    !subscriptionLocked &&
    (profile.role === "company_admin" ||
      profile.role === "hr" ||
      profile.role === "manager")

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">HR Solutions</span>
                <span className="truncate text-xs text-muted-foreground">
                  HR Management
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {(subscriptionLocked ? BILLING_NAV : DASHBOARD_NAV).map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={pathname === item.url}
                    tooltip={t(item.url)}
                    render={<Link href={item.url} />}
                  >
                    <item.icon className={item.color} />
                    <span>{t(item.url)}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {showPersonalNav &&
                PERSONAL_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname === item.url}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("employees")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {EMPLOYEES_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showTeamNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("team")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {TEAM_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("payroll")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {PAYROLL_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("timeTracking")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {TIME_TRACKING_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("employeeRequests")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {EMPLOYEE_REQUESTS_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("helpdesk")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {HELPDESK_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("benefits")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {BENEFIT_CLAIMS_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("recruitment")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {RECRUITMENT_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("reports")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {REPORTS_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {SETTINGS_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname === item.url}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("company")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {COMPANY_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname === item.url}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showSuperAdminNav && (
          <SidebarGroup>
            <SidebarGroupLabel>{tGroup("platform")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {SUPER_ADMIN_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={t(item.url)}
                      render={<Link href={item.url} />}
                    >
                      <item.icon className={item.color} />
                      <span>{t(item.url)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <NavUser profile={profile} />
      </SidebarFooter>
    </Sidebar>
  )
}
