export type ShiftAssignmentSource = "hr_direct" | "manager_request_approved" | "initial";

export type EmployeeShiftAssignment = {
  id: string;
  company_id: string;
  employee_id: string;
  shift_id: string | null;
  effective_from: string;
  assignment_source: ShiftAssignmentSource;
  assigned_by: string | null;
  requested_by: string | null;
  reason: string | null;
  created_at: string;
};

export type ShiftChangeRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export type ShiftChangeRequest = {
  id: string;
  company_id: string;
  employee_id: string;
  requested_by: string;
  current_shift_id: string | null;
  requested_shift_id: string | null;
  effective_date: string;
  reason: string | null;
  status: ShiftChangeRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
};
