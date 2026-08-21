export type ExpenseCategory = {
  id: string;
  company_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ExpenseStatus = "draft" | "submitted" | "approved" | "rejected" | "paid";

export type Expense = {
  id: string;
  company_id: string;
  employee_id: string;
  category_id: string;
  amount: number;
  expense_date: string;
  description: string | null;
  receipt_path: string | null;
  status: ExpenseStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
};

export const EXPENSE_STATUS_LABELS: Record<ExpenseStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
  paid: "Paid",
};
