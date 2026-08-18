export type DocumentType =
  | "employment_contract"
  | "id_passport"
  | "work_permit"
  | "visa"
  | "tax_document"
  | "certificate"
  | "qualification"
  | "company_policy"
  | "warning_letter"
  | "promotion_letter"
  | "salary_letter"
  | "resignation_document"
  | "other";

export type DocumentVisibility = "hr_only" | "employee_visible";

export type EmployeeDocument = {
  id: string;
  company_id: string;
  employee_id: string;
  uploaded_by: string | null;
  document_name: string;
  document_type: DocumentType;
  file_path: string;
  issued_date: string | null;
  expiry_date: string | null;
  issuing_authority: string | null;
  visibility: DocumentVisibility;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  employment_contract: "Employment contract",
  id_passport: "ID / Passport",
  work_permit: "Work permit",
  visa: "Visa",
  tax_document: "Tax document",
  certificate: "Certificate",
  qualification: "Qualification",
  company_policy: "Company policy",
  warning_letter: "Warning letter",
  promotion_letter: "Promotion letter",
  salary_letter: "Salary letter",
  resignation_document: "Resignation document",
  other: "Other",
};

export const DOCUMENT_VISIBILITY_LABELS: Record<DocumentVisibility, string> = {
  hr_only: "HR only",
  employee_visible: "Visible to employee",
};

// Matches the spec's own examples ("Passport expires in 30 days",
// "Employment contract expires in 60 days") with one uniform threshold
// rather than a per-type configurable window — that's a Module 45
// (HR Settings) refinement, not needed for the core feature to work.
export const EXPIRY_WARNING_DAYS = 30;
