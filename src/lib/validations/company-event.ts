import { z } from "zod";

const optionalUuid = z.union([z.literal(""), z.uuid()]).optional();

export const companyEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  branch_id: optionalUuid,
  department_id: optionalUuid,
});

export type CompanyEventInput = z.infer<typeof companyEventSchema>;
