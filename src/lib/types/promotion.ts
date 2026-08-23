export type Promotion = {
  id: string;
  company_id: string;
  employee_id: string;
  previous_position: string | null;
  new_position: string;
  previous_salary: number | null;
  new_salary: number;
  effective_date: string;
  reason: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
};
