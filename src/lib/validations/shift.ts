import { z } from "zod";

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM format");

const optionalTime = z.union([z.literal(""), timeString]).optional();

export const shiftSchema = z
  .object({
    name: z.string().trim().min(1, "Shift name is required").max(100),
    start_time: timeString,
    end_time: timeString,
    break_start: optionalTime,
    break_end: optionalTime,
    working_days: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Select at least one working day"),
    grace_minutes: z.coerce.number().int().min(0).max(180),
    is_active: z.boolean(),
  })
  .refine((data) => Boolean(data.break_start) === Boolean(data.break_end), {
    message: "Set both a break start and end, or leave both empty.",
    path: ["break_end"],
  });

export type ShiftInput = z.infer<typeof shiftSchema>;
