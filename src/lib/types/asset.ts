export type AssetStatus = "available" | "assigned" | "under_maintenance" | "retired";

export type CompanyAsset = {
  id: string;
  company_id: string;
  asset_tag: string;
  name: string;
  category: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_cost: number | null;
  status: AssetStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type AssetAssignment = {
  id: string;
  asset_id: string;
  employee_id: string;
  assigned_date: string;
  assigned_by: string | null;
  returned_date: string | null;
  returned_condition: string | null;
  notes: string | null;
  created_at: string;
};

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  available: "Available",
  assigned: "Assigned",
  under_maintenance: "Under maintenance",
  retired: "Retired",
};
