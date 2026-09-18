export type AuditAction = "insert" | "update" | "delete";

export type AuditLogTable =
  | "branches"
  | "departments"
  | "shifts"
  | "leave_types"
  | "expense_categories"
  | "salary_components"
  | "announcements"
  | "holidays"
  | "company_events"
  | "approval_chain_steps"
  | "salary_structures"
  | "companies"
  | "profiles"
  | "offboardings"
  | "pay_runs"
  | "company_subscriptions";

export type AuditLog = {
  id: string;
  company_id: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string | null;
  table_name: AuditLogTable;
  record_id: string;
  action: AuditAction;
  diff: Record<string, unknown>;
  created_at: string;
};

export const AUDIT_LOG_TABLE_LABELS: Record<AuditLogTable, string> = {
  branches: "Branch",
  departments: "Department",
  shifts: "Shift",
  leave_types: "Leave type",
  expense_categories: "Expense category",
  salary_components: "Salary component",
  announcements: "Announcement",
  holidays: "Holiday",
  company_events: "Calendar event",
  approval_chain_steps: "Approval chain step",
  salary_structures: "Salary structure",
  companies: "Company profile",
  profiles: "Employee",
  offboardings: "Offboarding case",
  pay_runs: "Pay run",
  company_subscriptions: "Subscription",
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  insert: "Created",
  update: "Updated",
  delete: "Deleted",
};
