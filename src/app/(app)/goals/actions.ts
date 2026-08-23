"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { goalProgressSchema, goalSchema } from "@/lib/validations/goal";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function createOwnGoal(input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("goals").insert({
    company_id: profile.company_id,
    employee_id: profile.id,
    assigned_by: profile.id,
    title: data.title,
    description: data.description || null,
    target: data.target || null,
    deadline: data.deadline || null,
  });

  if (error) return { error: error.message };

  revalidatePath("/goals");
  revalidatePath("/");
  return { success: true };
}

export async function updateOwnGoal(goalId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = goalSchema.safeParse(input);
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

  revalidatePath("/goals");
  return { success: true };
}

export async function updateGoalProgress(goalId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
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

  revalidatePath("/goals");
  revalidatePath("/goals/team");
  revalidatePath("/");
  return { success: true };
}

export async function deleteOwnGoal(goalId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("goals").delete().eq("id", goalId);
  if (error) return { error: error.message };

  revalidatePath("/goals");
  revalidatePath("/");
  return { success: true };
}
