import { z } from "zod";

const ratingValue = z.number().int().min(1, "Rate 1-5").max(5, "Rate 1-5");

export const performanceReviewSchema = z.object({
  employee_id: z.uuid("Choose an employee"),
  period: z.enum(["monthly", "quarterly", "half_year", "annual"]),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  comments: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  ratings: z.object({
    communication: ratingValue,
    teamwork: ratingValue,
    productivity: ratingValue,
    attendance: ratingValue,
    leadership: ratingValue,
    technical_skills: ratingValue,
    customer_service: ratingValue,
  }),
});

export type PerformanceReviewInput = z.infer<typeof performanceReviewSchema>;
