"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { salaryComponentSchema } from "@/lib/validations/payroll";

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
      error: "You don't have permission to manage salary components.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createSalaryComponent(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = salaryComponentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("salary_components").insert({
    company_id: companyId,
    name: data.name,
    component_type: data.component_type,
    calculation_type: data.calculation_type,
    is_active: data.is_active,
  });

  if (error) {
    if (error.code === "23505") return { error: "A component with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/salary-components");
  return { success: true };
}

export async function updateSalaryComponent(
  componentId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = salaryComponentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("salary_components")
    .update({
      name: data.name,
      component_type: data.component_type,
      calculation_type: data.calculation_type,
      is_active: data.is_active,
    })
    .eq("id", componentId);

  if (error) {
    if (error.code === "23505") return { error: "A component with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/salary-components");
  return { success: true };
}

export async function deleteSalaryComponent(componentId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("salary_components").delete().eq("id", componentId);

  if (error) {
    if (error.code === "23503") {
      return {
        error: "This component is used in one or more salary structures — deactivate it instead of deleting.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/company/salary-components");
  return { success: true };
}
