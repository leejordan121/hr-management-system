import { z } from "zod";

const optionalUuid = z.union([z.literal(""), z.uuid()]).optional();

export const departmentSchema = z.object({
  name: z.string().trim().min(1, "Department name is required").max(200),
  code: z.union([z.literal(""), z.string().trim().max(50)]).optional(),
  branch_id: optionalUuid,
  parent_department_id: optionalUuid,
  department_head_id: optionalUuid,
  default_shift_id: optionalUuid,
  description: z
    .union([z.literal(""), z.string().trim().max(1000)])
    .optional(),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;
