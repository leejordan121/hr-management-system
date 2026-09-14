export type ApprovalSubjectType =
  | "leave_request"
  | "expense"
  | "offboarding"
  | "time_entry"
  | "profile_change"
  | "employee_request"
  | "benefit_claim"
  | "shift_change";
export type ApprovalStepType = "manager_of_record" | "admin_hr";
export type ApprovalDecisionType = "approved" | "rejected";

export type ApprovalChain = {
  id: string;
  company_id: string;
  subject_type: ApprovalSubjectType;
  created_at: string;
  updated_at: string;
};

export type ApprovalChainStep = {
  id: string;
  chain_id: string;
  step_order: number;
  approver_type: ApprovalStepType;
};

export type ApprovalRequest = {
  id: string;
  company_id: string;
  subject_type: ApprovalSubjectType;
  subject_id: string;
  employee_id: string;
  chain_id: string | null;
  steps: ApprovalStepType[];
  current_step_order: number;
  created_at: string;
  updated_at: string;
};

export type ApprovalDecision = {
  id: string;
  approval_request_id: string | null;
  company_id: string;
  subject_type: ApprovalSubjectType;
  subject_id: string;
  employee_id: string;
  step_order: number;
  approver_id: string;
  decision: ApprovalDecisionType;
  notes: string | null;
  decided_at: string;
};

export const APPROVAL_SUBJECT_TYPE_LABELS: Record<ApprovalSubjectType, string> = {
  leave_request: "Leave",
  expense: "Expenses",
  offboarding: "Offboarding",
  time_entry: "Time Entries",
  profile_change: "Profile Changes",
  employee_request: "Employee Requests",
  benefit_claim: "Benefit Claims",
  shift_change: "Shift Changes",
};

export const APPROVAL_STEP_TYPE_LABELS: Record<ApprovalStepType, string> = {
  manager_of_record: "Manager",
  admin_hr: "Admin/HR",
};

// Leave/Expenses are the only two subject types with a real manager-of-
// record branch in their guard trigger -- Offboarding/Time Entries were
// deliberately scoped admin/hr-only when built, and the DB enforces that
// (guard_approval_chain_step_types) regardless of what this constant says,
// but this is what drives whether the config UI even shows an edit control.
export const CONFIGURABLE_SUBJECT_TYPES: ApprovalSubjectType[] = ["leave_request", "expense"];

// The only four valid non-empty step sequences given two approver types and
// a two-step maximum -- a small closed set, so a preset picker beats a
// generic add/remove/reorder step-builder UI.
export type ApprovalChainPreset =
  | "manager_only"
  | "admin_hr_only"
  | "manager_then_admin_hr"
  | "admin_hr_then_manager";

export const APPROVAL_CHAIN_PRESET_STEPS: Record<ApprovalChainPreset, ApprovalStepType[]> = {
  manager_only: ["manager_of_record"],
  admin_hr_only: ["admin_hr"],
  manager_then_admin_hr: ["manager_of_record", "admin_hr"],
  admin_hr_then_manager: ["admin_hr", "manager_of_record"],
};

export const APPROVAL_CHAIN_PRESET_LABELS: Record<ApprovalChainPreset, string> = {
  manager_only: "Manager only",
  admin_hr_only: "Admin/HR only",
  manager_then_admin_hr: "Manager, then Admin/HR",
  admin_hr_then_manager: "Admin/HR, then Manager",
};

export function stepsToPreset(steps: ApprovalStepType[]): ApprovalChainPreset | null {
  const key = steps.join(",");
  for (const [preset, presetSteps] of Object.entries(APPROVAL_CHAIN_PRESET_STEPS)) {
    if (presetSteps.join(",") === key) return preset as ApprovalChainPreset;
  }
  return null;
}
