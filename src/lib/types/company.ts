export type Company = {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  legal_name: string | null;
  logo_url: string | null;
  registration_number: string | null;
  tax_number: string | null;
  industry: string | null;
  company_type: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  state_province: string | null;
  postal_code: string | null;
  country: string | null;
  timezone: string;
  currency: string;
  date_format: string;
  fiscal_year_start_month: number;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type Branch = {
  id: string;
  company_id: string;
  name: string;
  code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Department = {
  id: string;
  company_id: string;
  branch_id: string | null;
  parent_department_id: string | null;
  department_head_id: string | null;
  default_shift_id: string | null;
  name: string;
  code: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
};
