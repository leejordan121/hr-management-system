import { z } from "zod";

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]).optional();

export const companyProfileSchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(200),
  legal_name: optionalText(200),
  registration_number: optionalText(100),
  tax_number: optionalText(100),
  industry: optionalText(100),
  company_type: optionalText(100),
  website: z
    .union([z.literal(""), z.url("Enter a valid URL").max(255)])
    .optional(),
  email: z
    .union([z.literal(""), z.email("Enter a valid email").max(255)])
    .optional(),
  phone: optionalText(50),
  address_line1: optionalText(255),
  city: optionalText(100),
  state_province: optionalText(100),
  postal_code: optionalText(20),
  country: optionalText(100),
  timezone: z.string().trim().min(1, "Timezone is required").max(100),
  currency: z
    .string()
    .trim()
    .length(3, "Use a 3-letter currency code (e.g. USD)")
    .toUpperCase(),
  date_format: z.string().trim().min(1, "Date format is required").max(20),
  fiscal_year_start_month: z.coerce.number().int().min(1).max(12),
  description: optionalText(2000),
});

export type CompanyProfileInput = z.infer<typeof companyProfileSchema>;

export const createCompanySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(200),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(100)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and hyphens only",
    ),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
