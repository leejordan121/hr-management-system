import { z } from "zod";

export const benefitPlanSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  type: z.enum(["health", "dental", "vision", "life", "retirement", "other"]),
  provider: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  employee_cost: z.union([z.literal(""), z.coerce.number().min(0)]).optional(),
  employer_cost: z.union([z.literal(""), z.coerce.number().min(0)]).optional(),
  status: z.enum(["active", "inactive"]),
});

export type BenefitPlanInput = z.infer<typeof benefitPlanSchema>;

export const enrollBenefitSchema = z.object({
  coverage_level: z.enum(["individual", "family"]),
});

export type EnrollBenefitInput = z.infer<typeof enrollBenefitSchema>;
