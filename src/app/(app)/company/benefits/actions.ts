"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { benefitPlanSchema } from "@/lib/validations/benefit";

export type ActionResult = { error: string } | { success: true };

function toPlanFields(data: {
  name: string;
  type: string;
  provider?: string;
  description?: string;
  employee_cost?: number | string;
  employer_cost?: number | string;
  annual_limit?: number | string;
  status: string;
}) {
  return {
    name: data.name,
    type: data.type,
    provider: data.provider || null,
    description: data.description || null,
    employee_cost: data.employee_cost === "" || data.employee_cost === undefined ? 0 : Number(data.employee_cost),
    employer_cost: data.employer_cost === "" || data.employer_cost === undefined ? 0 : Number(data.employer_cost),
    annual_limit: data.annual_limit === "" || data.annual_limit === undefined ? null : Number(data.annual_limit),
    status: data.status,
  };
}

export async function createBenefitPlan(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = benefitPlanSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("benefit_plans").insert({
    company_id: check.companyId,
    ...toPlanFields(parsed.data),
  });
  if (error) return { error: error.message };

  revalidatePath("/company/benefits");
  return { success: true };
}

export async function updateBenefitPlan(planId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = benefitPlanSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_plans")
    .update(toPlanFields(parsed.data))
    .eq("id", planId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath("/company/benefits");
  revalidatePath("/benefits");
  return { success: true };
}

export async function archiveOrDeleteBenefitPlan(planId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_plans")
    .delete()
    .eq("id", planId)
    .eq("company_id", check.companyId);
  if (!error) {
    revalidatePath("/company/benefits");
    return { success: true };
  }

  if (error.code === "23503") {
    const { error: deactivateError } = await supabase
      .from("benefit_plans")
      .update({ status: "inactive" })
      .eq("id", planId);
    if (deactivateError) return { error: deactivateError.message };
    revalidatePath("/company/benefits");
    revalidatePath("/benefits");
    return { success: true };
  }

  return { error: error.message };
}

export async function enrollEmployeeInPlan(planId: string, employeeId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("benefit_enrollments").insert({
    plan_id: planId,
    employee_id: employeeId,
  });
  if (error) {
    if (error.code === "23505") return { error: "This employee is already enrolled in this plan." };
    return { error: error.message };
  }

  revalidatePath("/company/benefits");
  return { success: true };
}

export async function terminateEnrollment(enrollmentId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_enrollments")
    .update({ status: "terminated" })
    .eq("id", enrollmentId);
  if (error) return { error: error.message };

  revalidatePath("/company/benefits");
  return { success: true };
}
