import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");

// Employees can only ever submit a resignation for themselves -- exit_type is
// fixed server-side, so it isn't part of this form.
export const resignationSchema = z.object({
  reason: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  notice_date: z.union([z.literal(""), isoDate]).optional(),
  last_working_day: isoDate,
});

export type ResignationInput = z.infer<typeof resignationSchema>;

export const initiateOffboardingSchema = z.object({
  employee_id: z.uuid("Choose an employee"),
  exit_type: z.enum(["resignation", "termination", "retirement"]),
  reason: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  notice_date: z.union([z.literal(""), isoDate]).optional(),
  last_working_day: isoDate,
});

export type InitiateOffboardingInput = z.infer<typeof initiateOffboardingSchema>;

export const offboardingDetailsSchema = z.object({
  exit_type: z.enum(["resignation", "termination", "retirement"]),
  reason: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  notice_date: z.union([z.literal(""), isoDate]).optional(),
  last_working_day: isoDate,
});

export type OffboardingDetailsInput = z.infer<typeof offboardingDetailsSchema>;

export const checklistSchema = z.object({
  assets_returned: z.boolean(),
  access_revoked: z.boolean(),
  final_settlement_processed: z.boolean(),
  exit_interview_completed: z.boolean(),
});

export type ChecklistInput = z.infer<typeof checklistSchema>;
