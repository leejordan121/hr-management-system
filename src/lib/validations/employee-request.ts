import { z } from "zod";

export const employeeRequestSchema = z.object({
  request_type: z.enum(["id_card_reissue", "letter_request", "equipment_request", "access_request", "other"]),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
});

export type EmployeeRequestInput = z.infer<typeof employeeRequestSchema>;

export const employeeRequestReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type EmployeeRequestReviewInput = z.infer<typeof employeeRequestReviewSchema>;
