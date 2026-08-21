// Employee statuses payroll pays: excludes resigned/terminated/retired/
// archived/suspended. Shared by run-payroll.ts (who gets a payslip),
// dashboard stats (who's missing salary setup), and the salary-structures
// employee list -- keep these in sync by importing this, not re-typing it.
export const PAYROLL_ELIGIBLE_STATUSES = ["active", "probation", "on_leave"] as const;

export type SalaryComponentType = "earning" | "deduction";
export type SalaryCalculationType = "fixed" | "percent_of_basic";

export type SalaryComponent = {
  id: string;
  company_id: string;
  name: string;
  component_type: SalaryComponentType;
  calculation_type: SalaryCalculationType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type SalaryStructure = {
  id: string;
  company_id: string;
  employee_id: string;
  basic_salary: number;
  effective_from: string;
  created_at: string;
  updated_at: string;
};

export type SalaryStructureItem = {
  id: string;
  salary_structure_id: string;
  component_id: string;
  value: number;
};

export type PayRunStatus = "draft" | "finalized" | "paid";

export type PayRun = {
  id: string;
  company_id: string;
  period_start: string;
  period_end: string;
  status: PayRunStatus;
  finalized_at: string | null;
  finalized_by: string | null;
  paid_at: string | null;
  paid_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Payslip = {
  id: string;
  pay_run_id: string;
  company_id: string;
  employee_id: string;
  basic_salary: number;
  gross_earnings: number;
  total_deductions: number;
  net_pay: number;
  working_days: number;
  paid_days: number;
  unpaid_leave_days: number;
  created_at: string;
  updated_at: string;
};

export type PayslipItem = {
  id: string;
  payslip_id: string;
  component_id: string | null;
  component_name: string;
  component_type: SalaryComponentType;
  amount: number;
  created_at: string;
};

export const SALARY_COMPONENT_TYPE_LABELS: Record<SalaryComponentType, string> = {
  earning: "Earning",
  deduction: "Deduction",
};

export const SALARY_CALCULATION_TYPE_LABELS: Record<SalaryCalculationType, string> = {
  fixed: "Fixed amount",
  percent_of_basic: "% of basic",
};

export const PAY_RUN_STATUS_LABELS: Record<PayRunStatus, string> = {
  draft: "Draft",
  finalized: "Finalized",
  paid: "Paid",
};
