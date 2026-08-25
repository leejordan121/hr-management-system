// A static, hand-audited description of what each of the 5 system roles can
// actually do, module by module. This is NOT read from a database table and
// nothing here is user-editable -- roles and their access are fixed by the
// RLS policies across supabase/migrations/*.sql, and this file exists purely
// to make that enforcement legible in one place (Module 38's "don't just use
// Admin=Yes/Employee=No" principle, applied as documentation rather than as
// a second, disconnected-from-reality permission system). Keep this in sync
// whenever a migration changes who can do what -- an inaccurate audit page
// is worse than no audit page.

export type RoleAccess = {
  items: string[];
};

export type ModulePermissions = {
  module: string;
  superAdmin: RoleAccess;
  adminHr: RoleAccess;
  manager: RoleAccess;
  employee: RoleAccess;
};

const FULL_ACCESS: RoleAccess = { items: ["Full access, across every company"] };
const NO_ACCESS: RoleAccess = { items: ["No access"] };

export const PERMISSION_MATRIX: ModulePermissions[] = [
  {
    module: "Employees",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["View all employees", "Create", "Edit any profile"] },
    manager: { items: ["View all employees (company directory)", "Edit own profile only"] },
    employee: { items: ["View all employees (company directory)", "Edit own profile (limited fields)"] },
  },
  {
    module: "Attendance",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["View all", "Create / edit / delete any record", "Manual entry & backdating"] },
    manager: { items: ["View direct reports' attendance (read-only)"] },
    employee: { items: ["View own", "Check in / out today only", "Edit today's check-out, break, notes"] },
  },
  {
    module: "Leave",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on requests, types, balances", "Approve / reject at any step"] },
    manager: { items: ["View direct reports' requests", "Approve / reject direct reports' requests (when it's their turn in the chain)"] },
    employee: { items: ["View own", "Submit own request", "Cancel own request while still pending"] },
  },
  {
    module: "Payroll",
    superAdmin: { items: ["Full access, except a paid pay run is locked for everyone"] },
    adminHr: { items: ["Full CRUD on structures, components, pay runs, payslips", "Locked once a pay run is paid"] },
    manager: NO_ACCESS,
    employee: { items: ["View own payslip, once finalized (not while still draft)"] },
  },
  {
    module: "Expenses",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD", "Approve / reject / mark paid"] },
    manager: { items: ["View direct reports' expense claims", "Approve / reject direct reports' claims (when it's their turn in the chain)"] },
    employee: { items: ["View own", "Submit own claim", "Edit own draft, withdraw own submitted", "Delete own draft"] },
  },
  {
    module: "Documents (Employee + Company Library)",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on employee documents, company-wide", "Full CRUD on the company document library"] },
    manager: NO_ACCESS,
    employee: { items: ["View own documents marked \"employee visible\"", "View company library documents marked \"employee visible\""] },
  },
  {
    module: "Performance (Goals & Reviews)",
    superAdmin: { items: ["Full access, except a submitted review is locked for everyone"] },
    adminHr: { items: ["Full CRUD on goals", "Full CRUD on reviews (locked once submitted)"] },
    manager: {
      items: [
        "Goals: assign to self or direct reports, edit as assigner, delete only ones they assigned",
        "Reviews: author drafts for direct reports, view direct reports' reviews once submitted",
      ],
    },
    employee: {
      items: [
        "Goals: create own, edit own progress/status only",
        "Reviews: view own once submitted, edit only their own comments field",
      ],
    },
  },
  {
    module: "Recruitment",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on job positions and candidates"] },
    manager: NO_ACCESS,
    employee: { items: ["View open positions", "View a candidate only if from their own referral", "Manage own referrals"] },
  },
  {
    module: "Onboarding & Offboarding",
    superAdmin: { items: ["Full access, except completed/rejected/withdrawn cases are locked for everyone"] },
    adminHr: { items: ["Full CRUD, approve, complete"] },
    manager: {
      items: [
        "Onboarding: no access",
        "Offboarding: view direct reports' cases, initiate one for a direct report, withdraw only ones they initiated",
      ],
    },
    employee: {
      items: [
        "Onboarding: no access, not even to their own case",
        "Offboarding: initiate and view their own resignation, withdraw their own request",
      ],
    },
  },
  {
    module: "Assets & Company Property",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD", "Assign / return company assets", "Manage the company property registry"] },
    manager: NO_ACCESS,
    employee: { items: ["View assets currently or previously assigned to them", "No access to company property registry"] },
  },
  {
    module: "Training, Skills & Certifications",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on the course/skill catalogs", "View-only on employee training, skills, certifications"] },
    manager: NO_ACCESS,
    employee: { items: ["View active catalogs", "Full self-service on own training enrollment, skills, certifications"] },
  },
  {
    module: "Company Policies",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD", "Draft, publish, archive"] },
    manager: { items: ["View published policies", "Acknowledge (same as any employee)"] },
    employee: { items: ["View published policies", "Acknowledge (permanent, no edit or delete)"] },
  },
  {
    module: "Announcements & Directory",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on announcements, holidays, company events"] },
    manager: { items: ["View all announcements, holidays, events, and the full company directory"] },
    employee: { items: ["View all announcements, holidays, events, and the full company directory"] },
  },
  {
    module: "Tasks & Projects",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on tasks, company-wide", "Full CRUD on projects"] },
    manager: {
      items: [
        "Tasks: assign to self or direct reports, edit as assigner, update status as assignee, delete only ones assigned",
        "Projects: view all, create and manage own as owner (no delete)",
      ],
    },
    employee: {
      items: [
        "Tasks: same as manager, but can only assign to self",
        "Projects: view all, create and manage own as owner (no delete)",
      ],
    },
  },
  {
    module: "Time Tracking",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD", "Approve / reject"] },
    manager: NO_ACCESS,
    employee: { items: ["View / create / edit own (draft or submitted)", "Withdraw submitted, delete own draft"] },
  },
  {
    module: "Helpdesk",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD", "Assign tickets", "Manage ticket lifecycle"] },
    manager: NO_ACCESS,
    employee: { items: ["View / create own tickets", "Close or reopen own tickets", "Message on own open tickets"] },
  },
  {
    module: "Employee Requests & Benefits",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD", "Approve / reject requests and claims"] },
    manager: NO_ACCESS,
    employee: {
      items: [
        "Requests: create, edit, and withdraw own drafts",
        "Benefits: view active plans, enroll self, edit own enrollment, file/withdraw own claims",
      ],
    },
  },
  {
    module: "Company Settings",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full CRUD on branches, departments, shifts, leave types, expense categories, approval chains", "Company profile: company_admin only can edit -- HR has view-only access"] },
    manager: { items: ["View-only on all settings"] },
    employee: { items: ["View-only on all settings (salary components are invisible entirely)"] },
  },
  {
    module: "Reports & Analytics",
    superAdmin: FULL_ACCESS,
    adminHr: { items: ["Full read access (aggregated, read-only)"] },
    manager: NO_ACCESS,
    employee: NO_ACCESS,
  },
  {
    module: "Audit Logs",
    superAdmin: { items: ["Read access across every company", "No one, including super admin, can edit or delete an entry"] },
    adminHr: { items: ["Read own company's log (append-only)"] },
    manager: NO_ACCESS,
    employee: NO_ACCESS,
  },
];
