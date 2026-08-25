"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { addProjectMemberSchema, projectSchema } from "@/lib/validations/project";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function createProject(input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const ownerId = isAdminOrHr && data.owner_id ? data.owner_id : profile.id;

  const supabase = await createClient();
  const { error } = await supabase.from("projects").insert({
    company_id: profile.company_id,
    name: data.name,
    description: data.description || null,
    status: data.status,
    owner_id: ownerId,
    start_date: data.start_date || null,
    end_date: data.end_date || null,
    created_by: profile.id,
  });

  if (error) return { error: error.message };

  revalidatePath("/projects");
  return { success: true };
}

export async function updateProject(projectId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({
      name: data.name,
      description: data.description || null,
      status: data.status,
      owner_id: data.owner_id || null,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
    })
    .eq("id", projectId);

  if (error) return { error: error.message };

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  return { success: true };
}

export async function addProjectMember(projectId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = addProjectMemberSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("project_members").insert({
    project_id: projectId,
    employee_id: parsed.data.employee_id,
  });

  if (error) {
    if (error.code === "23505") return { error: "This person is already a member." };
    return { error: error.message };
  }

  revalidatePath(`/projects/${projectId}`);
  return { success: true };
}

export async function removeProjectMember(projectId: string, memberId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("project_members")
    .delete()
    .eq("id", memberId)
    .eq("project_id", projectId);

  if (error) return { error: error.message };

  revalidatePath(`/projects/${projectId}`);
  return { success: true };
}
