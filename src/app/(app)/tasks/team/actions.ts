"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { assignedTaskSchema, taskStatusSchema } from "@/lib/validations/task";

export type ActionResult = { error: string } | { success: true };

async function requireManagerOrAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    return { ok: false as const, error: "You don't have permission to assign tasks." };
  }
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function createAssignedTask(input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = assignedTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    company_id: profile.company_id,
    assignee_id: data.assignee_id,
    assigned_by: profile.id,
    title: data.title,
    description: data.description || null,
    priority: data.priority,
    due_date: data.due_date || null,
    project_id: data.project_id || null,
  });

  if (error) return { error: error.message };

  revalidatePath("/tasks/team");
  revalidatePath("/tasks");
  return { success: true };
}

export async function updateAssignedTask(taskId: string, input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const parsed = assignedTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({
      title: data.title,
      description: data.description || null,
      priority: data.priority,
      due_date: data.due_date || null,
      project_id: data.project_id || null,
    })
    .eq("id", taskId);

  if (error) return { error: error.message };

  revalidatePath("/tasks/team");
  return { success: true };
}

export async function updateTeamTaskStatus(taskId: string, input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const parsed = taskStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status: parsed.data.status })
    .eq("id", taskId);

  if (error) return { error: error.message };

  revalidatePath("/tasks/team");
  revalidatePath("/tasks");
  return { success: true };
}

export async function deleteAssignedTask(taskId: string): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", taskId);
  if (error) return { error: error.message };

  revalidatePath("/tasks/team");
  return { success: true };
}
