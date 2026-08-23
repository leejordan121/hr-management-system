export type OnboardingStatus = "in_progress" | "completed";

export type OnboardingChecklist = {
  account_created: boolean;
  email_created: boolean;
  department_assigned: boolean;
  manager_assigned: boolean;
  contract_uploaded: boolean;
  documents_collected: boolean;
  equipment_assigned: boolean;
  orientation_completed: boolean;
  policy_acknowledged: boolean;
  hr_forms_completed: boolean;
};

export type Onboarding = {
  id: string;
  company_id: string;
  employee_id: string;
  initiated_by: string | null;
  status: OnboardingStatus;
  checklist: OnboardingChecklist;
  completed_by: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export const ONBOARDING_STATUS_LABELS: Record<OnboardingStatus, string> = {
  in_progress: "In progress",
  completed: "Completed",
};

export const ONBOARDING_CHECKLIST_ITEMS: { key: keyof OnboardingChecklist; label: string }[] = [
  { key: "account_created", label: "Employee account created" },
  { key: "email_created", label: "Work email created" },
  { key: "department_assigned", label: "Department assigned" },
  { key: "manager_assigned", label: "Manager assigned" },
  { key: "contract_uploaded", label: "Contract uploaded" },
  { key: "documents_collected", label: "Documents collected" },
  { key: "equipment_assigned", label: "Equipment assigned" },
  { key: "orientation_completed", label: "Company orientation completed" },
  { key: "policy_acknowledged", label: "Policy acknowledgement" },
  { key: "hr_forms_completed", label: "HR forms completed" },
];

export function onboardingProgress(checklist: OnboardingChecklist): { done: number; total: number } {
  const values = Object.values(checklist);
  return { done: values.filter(Boolean).length, total: values.length };
}
