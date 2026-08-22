import { z } from "zod";

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");
const optionalUuid = z.union([z.literal(""), z.uuid()]).optional();

export const timeEntrySchema = z.object({
  task_id: optionalUuid,
  entry_date: dateString,
  hours: z.coerce.number().positive("Enter hours greater than 0").max(24, "Can't exceed 24 hours"),
  description: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type TimeEntryInput = z.infer<typeof timeEntrySchema>;

export const timeEntryReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type TimeEntryReviewInput = z.infer<typeof timeEntryReviewSchema>;
