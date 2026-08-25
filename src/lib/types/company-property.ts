export type CompanyPropertyCategory =
  | "office_equipment"
  | "furniture"
  | "vehicle"
  | "computer"
  | "software_license"
  | "access_card"
  | "other";

export type CompanyPropertyStatus = "active" | "in_storage" | "under_maintenance" | "retired";

export type CompanyProperty = {
  id: string;
  company_id: string;
  name: string;
  category: CompanyPropertyCategory;
  description: string | null;
  branch_id: string | null;
  department_id: string | null;
  vendor: string | null;
  quantity: number;
  purchase_date: string | null;
  purchase_cost: number | null;
  warranty_expiry_date: string | null;
  status: CompanyPropertyStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const COMPANY_PROPERTY_CATEGORY_LABELS: Record<CompanyPropertyCategory, string> = {
  office_equipment: "Office Equipment",
  furniture: "Furniture",
  vehicle: "Vehicle",
  computer: "Computer",
  software_license: "Software License",
  access_card: "Access Card",
  other: "Other",
};

export const COMPANY_PROPERTY_STATUS_LABELS: Record<CompanyPropertyStatus, string> = {
  active: "Active",
  in_storage: "In Storage",
  under_maintenance: "Under Maintenance",
  retired: "Retired",
};
