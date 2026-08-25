import { z } from "zod";

export const employeeReferralSchema = z.object({
  job_position_id: z.uuid("Choose a job position"),
  candidate_name: z.string().trim().min(1, "Name is required").max(200),
  candidate_email: z.email("Invalid email"),
  candidate_phone: z.union([z.literal(""), z.string().trim().max(50)]).optional(),
  notes: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
});

export type EmployeeReferralInput = z.infer<typeof employeeReferralSchema>;

export const referralReviewSchema = z.object({
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type ReferralReviewInput = z.infer<typeof referralReviewSchema>;
