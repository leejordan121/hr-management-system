import { z } from "zod";

import { optionalMoneyAmountSchema } from "./money";

export const companyPropertySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  category: z.enum([
    "office_equipment",
    "furniture",
    "vehicle",
    "computer",
    "software_license",
    "access_card",
    "other",
  ]),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  branch_id: z.union([z.literal(""), z.uuid()]).optional(),
  department_id: z.union([z.literal(""), z.uuid()]).optional(),
  vendor: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  quantity: z.coerce.number().int().positive().default(1),
  purchase_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  purchase_cost: optionalMoneyAmountSchema(12),
  warranty_expiry_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  status: z.enum(["active", "in_storage", "under_maintenance", "retired"]),
  notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type CompanyPropertyInput = z.infer<typeof companyPropertySchema>;
