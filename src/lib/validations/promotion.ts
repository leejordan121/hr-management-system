import { z } from "zod";

export const promotionSchema = z.object({
  new_position: z.string().trim().min(1, "New position is required").max(200),
  new_salary: z.coerce.number().positive("Enter a salary greater than 0"),
  effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  reason: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type PromotionInput = z.infer<typeof promotionSchema>;
