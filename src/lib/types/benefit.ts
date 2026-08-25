export type BenefitPlanType = "health" | "dental" | "vision" | "life" | "retirement" | "other";
export type BenefitPlanStatus = "active" | "inactive";
export type BenefitEnrollmentStatus = "enrolled" | "waived" | "terminated";
export type BenefitCoverageLevel = "individual" | "family";
export type BenefitClaimStatus = "draft" | "submitted" | "approved" | "rejected";

export type BenefitPlan = {
  id: string;
  company_id: string;
  name: string;
  type: BenefitPlanType;
  provider: string | null;
  description: string | null;
  employee_cost: number;
  employer_cost: number;
  annual_limit: number | null;
  status: BenefitPlanStatus;
  created_at: string;
  updated_at: string;
};

export type BenefitEnrollment = {
  id: string;
  plan_id: string;
  employee_id: string;
  status: BenefitEnrollmentStatus;
  coverage_level: BenefitCoverageLevel;
  enrolled_date: string;
  terminated_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const BENEFIT_PLAN_TYPE_LABELS: Record<BenefitPlanType, string> = {
  health: "Health",
  dental: "Dental",
  vision: "Vision",
  life: "Life Insurance",
  retirement: "Retirement",
  other: "Other",
};

export const BENEFIT_PLAN_STATUS_LABELS: Record<BenefitPlanStatus, string> = {
  active: "Active",
  inactive: "Inactive",
};

export const BENEFIT_ENROLLMENT_STATUS_LABELS: Record<BenefitEnrollmentStatus, string> = {
  enrolled: "Enrolled",
  waived: "Waived",
  terminated: "Terminated",
};

export const BENEFIT_COVERAGE_LEVEL_LABELS: Record<BenefitCoverageLevel, string> = {
  individual: "Individual",
  family: "Family",
};

export type BenefitClaim = {
  id: string;
  company_id: string;
  employee_id: string;
  enrollment_id: string;
  amount: number;
  claim_date: string;
  description: string | null;
  status: BenefitClaimStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
};

export const BENEFIT_CLAIM_STATUS_LABELS: Record<BenefitClaimStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
};
