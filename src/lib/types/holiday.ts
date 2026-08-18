export type HolidayType = "public" | "company" | "custom";

export type Holiday = {
  id: string;
  company_id: string;
  branch_id: string | null;
  department_id: string | null;
  name: string;
  date: string;
  holiday_type: HolidayType;
  is_recurring: boolean;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export const HOLIDAY_TYPE_LABELS: Record<HolidayType, string> = {
  public: "Public holiday",
  company: "Company holiday",
  custom: "Custom",
};
