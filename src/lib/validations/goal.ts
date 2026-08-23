import { z } from "zod";

// Shared by both self-created goals (no employee to pick, always you) and
// assigned goals (employee_id added on top -- see assignedGoalSchema).
export const goalSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  target: z.union([z.literal(""), z.string().trim().max(500)]).optional(),
  deadline: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
});

export type GoalInput = z.infer<typeof goalSchema>;

export const assignedGoalSchema = goalSchema.extend({
  employee_id: z.uuid("Choose an employee"),
});

export type AssignedGoalInput = z.infer<typeof assignedGoalSchema>;

export const goalProgressSchema = z.object({
  progress: z.number().int().min(0).max(100),
  status: z.enum(["not_started", "in_progress", "completed"]),
});

export type GoalProgressInput = z.infer<typeof goalProgressSchema>;
