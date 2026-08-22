export type TimeEntryStatus = "draft" | "submitted" | "approved" | "rejected";

export type TimeEntry = {
  id: string;
  company_id: string;
  employee_id: string;
  task_id: string | null;
  entry_date: string;
  hours: number;
  description: string | null;
  status: TimeEntryStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
};

export const TIME_ENTRY_STATUS_LABELS: Record<TimeEntryStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
};
