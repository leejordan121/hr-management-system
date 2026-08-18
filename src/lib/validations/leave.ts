import { z } from "zod";

export const leaveTypeSchema = z.object({
  name: z.string().trim().min(1, "Leave type name is required").max(100),
  is_paid: z.boolean(),
  requires_attachment: z.boolean(),
  default_allocation_days: z.coerce.number().min(0).max(365),
  is_active: z.boolean(),
});

export type LeaveTypeInput = z.infer<typeof leaveTypeSchema>;

export const leaveBalanceSchema = z.object({
  allocated_days: z.coerce.number().min(0).max(365),
});

export type LeaveBalanceInput = z.infer<typeof leaveBalanceSchema>;

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");

export const leaveRequestSchema = z
  .object({
    leave_type_id: z.uuid("Choose a leave type"),
    start_date: dateString,
    end_date: dateString,
    reason: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date can't be before the start date",
    path: ["end_date"],
  });

export type LeaveRequestInput = z.infer<typeof leaveRequestSchema>;

export const leaveReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type LeaveReviewInput = z.infer<typeof leaveReviewSchema>;
