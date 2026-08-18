import type { UserRole } from "@/lib/supabase/get-profile";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "temporary"
  | "intern"
  | "freelancer"
  | "consultant";

export type EmployeeStatus =
  | "active"
  | "probation"
  | "on_leave"
  | "suspended"
  | "resigned"
  | "terminated"
  | "retired"
  | "archived";

export type Employee = {
  id: string;
  company_id: string | null;
  branch_id: string | null;
  department_id: string | null;
  manager_id: string | null;
  shift_id: string | null;
  role: UserRole;
  full_name: string | null;
  email: string;
  is_active: boolean;
  employee_number: string | null;
  job_title: string | null;
  avatar_url: string | null;
  phone: string | null;
  gender: string | null;
  date_of_birth: string | null;
  nationality: string | null;
  address_line1: string | null;
  city: string | null;
  country: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  employment_type: EmploymentType | null;
  employee_status: EmployeeStatus;
  joining_date: string | null;
  confirmation_date: string | null;
  probation_end_date: string | null;
  contract_start_date: string | null;
  contract_end_date: string | null;
  work_location: string | null;
  created_at: string;
  updated_at: string;
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
  intern: "Intern",
  freelancer: "Freelancer",
  consultant: "Consultant",
};

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  active: "Active",
  probation: "Probation",
  on_leave: "On leave",
  suspended: "Suspended",
  resigned: "Resigned",
  terminated: "Terminated",
  retired: "Retired",
  archived: "Archived",
};
