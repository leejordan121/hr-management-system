import { z } from "zod";

export const DOCUMENT_TYPE_VALUES = [
  "employment_contract",
  "id_passport",
  "work_permit",
  "visa",
  "tax_document",
  "certificate",
  "qualification",
  "company_policy",
  "warning_letter",
  "promotion_letter",
  "salary_letter",
  "resignation_document",
  "other",
] as const;

export const DOCUMENT_VISIBILITY_VALUES = [
  "hr_only",
  "employee_visible",
] as const;

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]).optional();

const optionalDate = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")])
  .optional();

export const documentMetadataSchema = z.object({
  document_name: z
    .string()
    .trim()
    .min(1, "Document name is required")
    .max(200),
  document_type: z.enum(DOCUMENT_TYPE_VALUES),
  issued_date: optionalDate,
  expiry_date: optionalDate,
  issuing_authority: optionalText(200),
  visibility: z.enum(DOCUMENT_VISIBILITY_VALUES),
  notes: optionalText(1000),
});

export type DocumentMetadataInput = z.infer<typeof documentMetadataSchema>;
