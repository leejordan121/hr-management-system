"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { assignedGoalSchema, goalProgressSchema } from "@/lib/validations/goal";

export type ActionResult = { error: string } | { success: true };

async function requireManagerOrAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    return { ok: false as const, error: "You don't have permission to assign goals." };
  }
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function createAssignedGoal(input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = assignedGoalSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("goals").insert({
    company_id: profile.company_id,
    employee_id: data.employee_id,
    assigned_by: profile.id,
    title: data.title,
    description: data.description || null,
    target: data.target || null,
    deadline: data.deadline || null,
  });

  if (error) return { error: error.message };

  revalidatePath("/goals/team");
  revalidatePath("/goals");
  return { success: true };
}

export async function updateAssignedGoal(goalId: string, input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const parsed = assignedGoalSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("goals")
    .update({
      title: data.title,
      description: data.description || null,
      target: data.target || null,
      deadline: data.deadline || null,
    })
    .eq("id", goalId);

  if (error) return { error: error.message };

  revalidatePath("/goals/team");
  return { success: true };
}

export async function updateTeamGoalProgress(goalId: string, input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const parsed = goalProgressSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("goals")
    .update({ progress: parsed.data.progress, status: parsed.data.status })
    .eq("id", goalId);

  if (error) return { error: error.message };

  revalidatePath("/goals/team");
  revalidatePath("/goals");
  revalidatePath("/");
  return { success: true };
}

export async function deleteAssignedGoal(goalId: string): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("goals").delete().eq("id", goalId);
  if (error) return { error: error.message };

  revalidatePath("/goals/team");
  return { success: true };
}
