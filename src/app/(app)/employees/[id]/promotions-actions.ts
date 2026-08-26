"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { pickCurrentStructurePerEmployee } from "@/lib/payroll/run-payroll";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { promotionSchema } from "@/lib/validations/promotion";

import { upsertSalaryStructure } from "../../payroll/salary-structures/actions";

export type ActionResult = { error: string } | { success: true };

export async function createPromotion(employeeId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { companyId } = check;

  const parsed = promotionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("profiles")
    .select("job_title, joining_date")
    .eq("id", employeeId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (!employee) return { error: "Employee not found." };

  if (employee.joining_date && data.effective_date < employee.joining_date) {
    return { error: "Effective date can't be before the employee's joining date." };
  }

  const { data: structures } = await supabase
    .from("salary_structures")
    .select("employee_id, basic_salary, effective_from")
    .eq("employee_id", employeeId);

  const today = new Date().toISOString().slice(0, 10);
  const currentStructure = pickCurrentStructurePerEmployee(structures ?? [], today).get(employeeId);

  const salaryResult = await upsertSalaryStructure(
    employeeId,
    { basic_salary: data.new_salary, items: [] },
    data.effective_date,
  );
  if ("error" in salaryResult) return salaryResult;

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ job_title: data.new_position })
    .eq("id", employeeId);
  if (profileError) return { error: profileError.message };

  const actingProfile = await getCurrentProfile();
  const { error: promotionError } = await supabase.from("promotions").insert({
    company_id: companyId,
    employee_id: employeeId,
    previous_position: employee.job_title,
    new_position: data.new_position,
    previous_salary: currentStructure?.basic_salary ?? null,
    new_salary: data.new_salary,
    effective_date: data.effective_date,
    reason: data.reason || null,
    approved_by: actingProfile?.id ?? null,
  });
  if (promotionError) return { error: promotionError.message };

  revalidatePath(`/employees/${employeeId}`);
  revalidatePath("/payroll/salary-structures");
  return { success: true };
}
