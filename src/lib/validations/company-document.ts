import { z } from "zod";

import { DOCUMENT_VISIBILITY_VALUES } from "@/lib/validations/document";

export const COMPANY_DOCUMENT_CATEGORY_VALUES = [
  "legal",
  "hr",
  "finance",
  "policies",
  "contracts",
  "insurance",
  "licenses",
  "certificates",
  "other",
] as const;

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]).optional();

const optionalDate = z
  .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")])
  .optional();

export const companyDocumentSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  category: z.enum(COMPANY_DOCUMENT_CATEGORY_VALUES),
  issued_date: optionalDate,
  expiry_date: optionalDate,
  issuing_authority: optionalText(200),
  visibility: z.enum(DOCUMENT_VISIBILITY_VALUES),
  notes: optionalText(1000),
});

export type CompanyDocumentInput = z.infer<typeof companyDocumentSchema>;
