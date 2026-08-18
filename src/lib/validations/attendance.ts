import { z } from "zod";

export const ATTENDANCE_STATUS_VALUES = [
  "present",
  "absent",
  "late",
  "half_day",
  "holiday",
  "weekend",
  "leave",
  "work_from_home",
  "business_trip",
] as const;

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]).optional();

// Native <input type="time"> gives "HH:MM"; combined with the record's date
// on the server to build a full timestamp.
const optionalTime = z
  .union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/, "Invalid time")])
  .optional();

export const attendanceEntrySchema = z.object({
  employee_id: z.uuid("Choose an employee"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  check_in: optionalTime,
  check_out: optionalTime,
  break_start: optionalTime,
  break_end: optionalTime,
  status: z.enum(ATTENDANCE_STATUS_VALUES),
  notes: optionalText(500),
});

export type AttendanceEntryInput = z.infer<typeof attendanceEntrySchema>;
