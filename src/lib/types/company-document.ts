import type { DocumentVisibility } from "@/lib/types/document";

export type CompanyDocumentCategory =
  | "legal"
  | "hr"
  | "finance"
  | "policies"
  | "contracts"
  | "insurance"
  | "licenses"
  | "certificates"
  | "other";

export type CompanyDocument = {
  id: string;
  company_id: string;
  uploaded_by: string | null;
  name: string;
  category: CompanyDocumentCategory;
  file_path: string | null;
  issued_date: string | null;
  expiry_date: string | null;
  issuing_authority: string | null;
  visibility: DocumentVisibility;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const COMPANY_DOCUMENT_CATEGORY_LABELS: Record<CompanyDocumentCategory, string> = {
  legal: "Legal",
  hr: "HR",
  finance: "Finance",
  policies: "Policies",
  contracts: "Contracts",
  insurance: "Insurance",
  licenses: "Licenses",
  certificates: "Certificates",
  other: "Other",
};
