export type EmployeeReferralStatus = "draft" | "submitted" | "converted" | "declined";

export type EmployeeReferral = {
  id: string;
  company_id: string;
  referrer_id: string;
  job_position_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string | null;
  resume_path: string | null;
  notes: string | null;
  status: EmployeeReferralStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  candidate_id: string | null;
  created_at: string;
  updated_at: string;
};

export const EMPLOYEE_REFERRAL_STATUS_LABELS: Record<EmployeeReferralStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  converted: "Converted",
  declined: "Declined",
};
