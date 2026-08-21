"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { salaryComponentSchema } from "@/lib/validations/payroll";

export type ActionResult = { error: string } | { success: true };

export async function createSalaryComponent(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = salaryComponentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("salary_components").insert({
    company_id: check.companyId,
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
  const { data: updated, error } = await supabase
    .from("salary_components")
    .update({
      name: data.name,
      component_type: data.component_type,
      calculation_type: data.calculation_type,
      is_active: data.is_active,
    })
    .eq("id", componentId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) {
    if (error.code === "23505") return { error: "A component with that name already exists." };
    return { error: error.message };
  }
  if (!updated || updated.length === 0) return { error: "Component not found." };

  revalidatePath("/company/salary-components");
  return { success: true };
}

export async function deleteSalaryComponent(componentId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("salary_components")
    .delete()
    .eq("id", componentId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) {
    if (error.code === "23503") {
      return {
        error: "This component is used in one or more salary structures — deactivate it instead of deleting.",
      };
    }
    return { error: error.message };
  }
  if (!deleted || deleted.length === 0) return { error: "Component not found." };

  revalidatePath("/company/salary-components");
  return { success: true };
}
