export type GoalStatus = "not_started" | "in_progress" | "completed";

export type Goal = {
  id: string;
  company_id: string;
  employee_id: string;
  assigned_by: string | null;
  title: string;
  description: string | null;
  target: string | null;
  deadline: string | null;
  progress: number;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
};

export function isGoalOverdue(goal: Pick<Goal, "deadline" | "status">, today = new Date()): boolean {
  if (!goal.deadline || goal.status === "completed") return false;
  return new Date(`${goal.deadline}T00:00:00`) < today;
}
