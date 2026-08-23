"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { jobPositionSchema } from "@/lib/validations/recruitment";

export type ActionResult = { error: string } | { success: true };

function toInsertFields(data: ReturnType<typeof jobPositionSchema.parse>) {
  return {
    title: data.title,
    department_id: data.department_id || null,
    location: data.location || null,
    employment_type: data.employment_type || null,
    salary_range_min: data.salary_range_min === "" || data.salary_range_min === undefined ? null : data.salary_range_min,
    salary_range_max: data.salary_range_max === "" || data.salary_range_max === undefined ? null : data.salary_range_max,
    description: data.description || null,
    requirements: data.requirements || null,
    skills: data.skills || null,
    hiring_manager_id: data.hiring_manager_id || null,
    is_active: data.is_active,
  };
}

export async function createJobPosition(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = jobPositionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("job_positions").insert({
    company_id: check.companyId,
    ...toInsertFields(parsed.data),
  });

  if (error) return { error: error.message };

  revalidatePath("/recruitment/positions");
  return { success: true };
}

export async function updateJobPosition(positionId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = jobPositionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("job_positions")
    .update(toInsertFields(parsed.data))
    .eq("id", positionId);

  if (error) return { error: error.message };

  revalidatePath("/recruitment/positions");
  return { success: true };
}

export async function deleteJobPosition(positionId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("job_positions").delete().eq("id", positionId);

  if (error) {
    if (error.code === "23503") {
      return {
        error: "This position has candidates on record — deactivate it instead of deleting.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/recruitment/positions");
  return { success: true };
}
