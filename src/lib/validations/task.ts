import { z } from "zod";

// Shared by both self-created tasks (no assignee to pick, always you) and
// assigned tasks (assignee_id added on top -- see assignedTaskSchema).
export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  priority: z.enum(["low", "medium", "high"]),
  due_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  project_id: z.union([z.literal(""), z.uuid()]).optional(),
});

export type TaskInput = z.infer<typeof taskSchema>;

export const assignedTaskSchema = taskSchema.extend({
  assignee_id: z.uuid("Choose an assignee"),
});

export type AssignedTaskInput = z.infer<typeof assignedTaskSchema>;

export const taskStatusSchema = z.object({
  status: z.enum(["todo", "in_progress", "done"]),
});

export type TaskStatusInput = z.infer<typeof taskStatusSchema>;
