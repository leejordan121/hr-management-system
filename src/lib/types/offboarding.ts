import type { EmployeeStatus } from "@/lib/types/employee";

export type OffboardingExitType = "resignation" | "termination" | "retirement";
export type OffboardingStatus = "requested" | "active" | "completed" | "rejected" | "withdrawn";

export type OffboardingChecklist = {
  assets_returned: boolean;
  access_revoked: boolean;
  final_settlement_processed: boolean;
  exit_interview_completed: boolean;
};

export type Offboarding = {
  id: string;
  company_id: string;
  employee_id: string;
  initiated_by: string;
  exit_type: OffboardingExitType;
  status: OffboardingStatus;
  reason: string | null;
  notice_date: string | null;
  last_working_day: string;
  checklist: OffboardingChecklist;
  decided_by: string | null;
  decided_at: string | null;
  completed_by: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export const EXIT_TYPE_LABELS: Record<OffboardingExitType, string> = {
  resignation: "Resignation",
  termination: "Termination",
  retirement: "Retirement",
};

export const OFFBOARDING_STATUS_LABELS: Record<OffboardingStatus, string> = {
  requested: "Requested",
  active: "In progress",
  completed: "Completed",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

// Once a case is closed out, the employee's directory-wide status flips to
// match -- this is what actually drops them out of active headcount and
// (via PAYROLL_ELIGIBLE_STATUSES) future payroll runs.
export const EXIT_TYPE_TO_EMPLOYEE_STATUS: Record<OffboardingExitType, EmployeeStatus> = {
  resignation: "resigned",
  termination: "terminated",
  retirement: "retired",
};

export const CHECKLIST_ITEMS: { key: keyof OffboardingChecklist; label: string }[] = [
  { key: "assets_returned", label: "Company assets returned" },
  { key: "access_revoked", label: "System access revoked" },
  { key: "final_settlement_processed", label: "Final settlement processed" },
  { key: "exit_interview_completed", label: "Exit interview completed" },
];
