import { z } from "zod";

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  status: z.enum(["active", "on_hold", "completed", "archived"]),
  owner_id: z.union([z.literal(""), z.uuid()]).optional(),
  start_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  end_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
});

export type ProjectInput = z.infer<typeof projectSchema>;

export const addProjectMemberSchema = z.object({
  employee_id: z.uuid("Choose an employee"),
});

export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
