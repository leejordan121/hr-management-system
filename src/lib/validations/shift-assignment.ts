import { z } from "zod";

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export const submitShiftChangeRequestSchema = z.object({
  employee_id: z.uuid("Select an employee"),
  requested_shift_id: z.uuid("Select a shift"),
  effective_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .refine((d) => d >= todayStr(), "Effective date can't be in the past"),
  reason: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type SubmitShiftChangeRequestInput = z.infer<typeof submitShiftChangeRequestSchema>;

export const shiftChangeReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type ShiftChangeReviewInput = z.infer<typeof shiftChangeReviewSchema>;
