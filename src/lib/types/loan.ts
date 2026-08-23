export type LoanType = "loan" | "advance";
export type LoanStatus = "active" | "completed" | "cancelled";
export type LoanInstallmentStatus = "pending" | "deducted" | "paid_manually" | "waived";

export type EmployeeLoan = {
  id: string;
  company_id: string;
  employee_id: string;
  loan_type: LoanType;
  principal_amount: number;
  installment_count: number;
  installment_amount: number;
  start_date: string;
  reason: string | null;
  status: LoanStatus;
  approved_by: string | null;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type LoanInstallment = {
  id: string;
  loan_id: string;
  installment_number: number;
  due_date: string;
  amount: number;
  status: LoanInstallmentStatus;
  payslip_id: string | null;
  paid_at: string | null;
};

export const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  loan: "Loan",
  advance: "Advance",
};

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const INSTALLMENT_STATUS_LABELS: Record<LoanInstallmentStatus, string> = {
  pending: "Pending",
  deducted: "Deducted",
  paid_manually: "Paid manually",
  waived: "Waived",
};
