import { z } from "zod";

const optionalUuid = z.union([z.literal(""), z.uuid()]).optional();

export const HOLIDAY_TYPE_VALUES = ["public", "company", "custom"] as const;

export const holidaySchema = z.object({
  name: z.string().trim().min(1, "Holiday name is required").max(150),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  holiday_type: z.enum(HOLIDAY_TYPE_VALUES),
  is_recurring: z.boolean(),
  branch_id: optionalUuid,
  department_id: optionalUuid,
  description: z.union([z.literal(""), z.string().trim().max(500)]).optional(),
});

export type HolidayInput = z.infer<typeof holidaySchema>;
