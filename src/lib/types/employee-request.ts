export type EmployeeRequestType =
  | "id_card_reissue"
  | "letter_request"
  | "equipment_request"
  | "access_request"
  | "other";

export type EmployeeRequestStatus = "draft" | "submitted" | "approved" | "rejected";

export type EmployeeRequest = {
  id: string;
  company_id: string;
  employee_id: string;
  request_type: EmployeeRequestType;
  title: string;
  description: string | null;
  status: EmployeeRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
};

export const EMPLOYEE_REQUEST_TYPE_LABELS: Record<EmployeeRequestType, string> = {
  id_card_reissue: "ID Card Reissue",
  letter_request: "Letter Request",
  equipment_request: "Equipment Request",
  access_request: "Access Request",
  other: "Other",
};

export const EMPLOYEE_REQUEST_STATUS_LABELS: Record<EmployeeRequestStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
};
