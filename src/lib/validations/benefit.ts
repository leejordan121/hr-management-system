import { z } from "zod";

export const benefitPlanSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  type: z.enum(["health", "dental", "vision", "life", "retirement", "other"]),
  provider: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  employee_cost: z.union([z.literal(""), z.coerce.number().min(0)]).optional(),
  employer_cost: z.union([z.literal(""), z.coerce.number().min(0)]).optional(),
  annual_limit: z.union([z.literal(""), z.coerce.number().min(0)]).optional(),
  status: z.enum(["active", "inactive"]),
});

export type BenefitPlanInput = z.infer<typeof benefitPlanSchema>;

export const enrollBenefitSchema = z.object({
  coverage_level: z.enum(["individual", "family"]),
});

export type EnrollBenefitInput = z.infer<typeof enrollBenefitSchema>;

export const benefitClaimSchema = z.object({
  enrollment_id: z.uuid("Choose a plan"),
  amount: z.coerce.number().positive("Enter an amount greater than 0"),
  claim_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  description: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type BenefitClaimInput = z.infer<typeof benefitClaimSchema>;

export const benefitClaimReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type BenefitClaimReviewInput = z.infer<typeof benefitClaimReviewSchema>;
