export type PolicyStatus = "draft" | "published" | "archived";

export type CompanyPolicy = {
  id: string;
  company_id: string;
  title: string;
  category: string | null;
  body: string | null;
  attachment_path: string | null;
  is_mandatory: boolean;
  version: number;
  status: PolicyStatus;
  published_at: string | null;
  published_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PolicyAcknowledgment = {
  id: string;
  policy_id: string;
  employee_id: string;
  version: number;
  acknowledged_at: string;
};

export const POLICY_STATUS_LABELS: Record<PolicyStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};
