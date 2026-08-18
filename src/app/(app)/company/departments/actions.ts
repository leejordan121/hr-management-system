"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { departmentSchema } from "@/lib/validations/department";

export type ActionResult = { error: string } | { success: true };

type PermissionCheck = { ok: true } | { ok: false; error: string };

async function requireCompanyAdminOrHr(): Promise<PermissionCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "super_admin"
  ) {
    return {
      ok: false,
      error: "You don't have permission to manage departments.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createDepartment(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = departmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("departments").insert({
    company_id: companyId,
    name: data.name,
    code: data.code || null,
    branch_id: data.branch_id || null,
    parent_department_id: data.parent_department_id || null,
    department_head_id: data.department_head_id || null,
    default_shift_id: data.default_shift_id || null,
    description: data.description || null,
  });

  if (error) {
    if (error.code === "23505") return { error: "That code is already used." };
    return { error: error.message };
  }

  revalidatePath("/company/departments");
  return { success: true };
}

export async function updateDepartment(
  departmentId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = departmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  if (data.parent_department_id === departmentId) {
    return { error: "A department can't be its own parent." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("departments")
    .update({
      name: data.name,
      code: data.code || null,
      branch_id: data.branch_id || null,
      parent_department_id: data.parent_department_id || null,
      department_head_id: data.department_head_id || null,
      default_shift_id: data.default_shift_id || null,
      description: data.description || null,
    })
    .eq("id", departmentId);

  if (error) {
    if (error.code === "23505") return { error: "That code is already used." };
    return { error: error.message };
  }

  revalidatePath("/company/departments");
  return { success: true };
}

export async function deleteDepartment(
  departmentId: string,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("departments")
    .delete()
    .eq("id", departmentId);

  if (error) return { error: error.message };

  revalidatePath("/company/departments");
  return { success: true };
}
