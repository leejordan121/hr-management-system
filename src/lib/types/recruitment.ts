import type { EmploymentType } from "@/lib/types/employee";

export type JobPosition = {
  id: string;
  company_id: string;
  title: string;
  department_id: string | null;
  location: string | null;
  employment_type: EmploymentType | null;
  salary_range_min: number | null;
  salary_range_max: number | null;
  description: string | null;
  requirements: string | null;
  skills: string | null;
  hiring_manager_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type CandidateStatus =
  | "applied"
  | "screening"
  | "interview"
  | "second_interview"
  | "offer"
  | "hired"
  | "rejected"
  | "withdrawn"
  | "on_hold";

export type Candidate = {
  id: string;
  company_id: string;
  job_position_id: string;
  name: string;
  email: string;
  phone: string | null;
  resume_path: string | null;
  skills: string | null;
  experience: string | null;
  education: string | null;
  source: string | null;
  interview_notes: string | null;
  status: CandidateStatus;
  created_at: string;
  updated_at: string;
};

export const CANDIDATE_STATUS_LABELS: Record<CandidateStatus, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  second_interview: "Second Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  on_hold: "On Hold",
};

export const CANDIDATE_STATUS_VALUES: CandidateStatus[] = [
  "applied",
  "screening",
  "interview",
  "second_interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
  "on_hold",
];
