export type PerformanceReviewPeriod = "monthly" | "quarterly" | "half_year" | "annual";
export type PerformanceReviewStatus = "draft" | "submitted";
export type PerformanceCategory =
  | "communication"
  | "teamwork"
  | "productivity"
  | "attendance"
  | "leadership"
  | "technical_skills"
  | "customer_service";

export type PerformanceReview = {
  id: string;
  company_id: string;
  employee_id: string;
  reviewer_id: string | null;
  period: PerformanceReviewPeriod;
  period_start: string;
  period_end: string;
  status: PerformanceReviewStatus;
  overall_score: number | null;
  comments: string | null;
  employee_comments: string | null;
  created_at: string;
  updated_at: string;
};

export type PerformanceReviewRating = {
  id: string;
  review_id: string;
  category: PerformanceCategory;
  rating: number;
};

export const PERFORMANCE_REVIEW_PERIOD_LABELS: Record<PerformanceReviewPeriod, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_year: "Half-year",
  annual: "Annual",
};

export const PERFORMANCE_REVIEW_STATUS_LABELS: Record<PerformanceReviewStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
};

export const PERFORMANCE_CATEGORY_LABELS: Record<PerformanceCategory, string> = {
  communication: "Communication",
  teamwork: "Teamwork",
  productivity: "Productivity",
  attendance: "Attendance",
  leadership: "Leadership",
  technical_skills: "Technical skills",
  customer_service: "Customer service",
};

export const PERFORMANCE_CATEGORY_VALUES: PerformanceCategory[] = [
  "communication",
  "teamwork",
  "productivity",
  "attendance",
  "leadership",
  "technical_skills",
  "customer_service",
];
