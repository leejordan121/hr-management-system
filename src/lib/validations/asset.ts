import { z } from "zod";

import { optionalMoneyAmountSchema } from "./money";

export const assetSchema = z.object({
  asset_tag: z.string().trim().min(1, "Asset tag is required").max(50),
  name: z.string().trim().min(1, "Name is required").max(200),
  category: z.union([z.literal(""), z.string().trim().max(100)]).optional(),
  serial_number: z.union([z.literal(""), z.string().trim().max(100)]).optional(),
  purchase_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  purchase_cost: optionalMoneyAmountSchema(12),
  notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type AssetInput = z.infer<typeof assetSchema>;

export const assignAssetSchema = z.object({
  employee_id: z.uuid("Select an employee"),
  assigned_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type AssignAssetInput = z.infer<typeof assignAssetSchema>;

export const returnAssetSchema = z.object({
  returned_condition: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
});

export type ReturnAssetInput = z.infer<typeof returnAssetSchema>;
