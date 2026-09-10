"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { salaryStructureSchema } from "@/lib/validations/payroll";

export type ActionResult = { error: string } | { success: true };

export async function upsertSalaryStructure(
  employeeId: string,
  input: unknown,
  effectiveFrom?: string,
  // The exact row being edited, when the caller already has one in hand
  // (the salary-structures page's own "Edit" dialog). Without this, an
  // edit that also changes effectiveFrom has no way to tell "move this
  // row's date" apart from "this is unrelated new data" -- the
  // employee_id+effective_from lookup below just misses (nothing has the
  // *new* date yet) and silently inserts a second, orphaned row instead,
  // leaving the original row -- and its old date -- exactly as it was.
  editingStructureId?: string,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { companyId } = check;

  const parsed = salaryStructureSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", employeeId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (!employee) return { error: "Employee not found." };

  // Defaults to today (the only date the page itself ever calls this
  // with); a caller like Module 17's promotion flow can pass a specific
  // date -- e.g. a near-future date HR is entering ahead of time.
  const asOf = effectiveFrom ?? new Date().toISOString().slice(0, 10);

  // Validate items before writing anything -- otherwise a rejected
  // percent-of-basic value would leave the basic_salary half of this
  // save already committed.
  if (data.items.length > 0) {
    const componentIds = data.items.map((item) => item.component_id);
    const { data: components } = await supabase
      .from("salary_components")
      .select("id, calculation_type")
      .in("id", componentIds);
    const calculationTypeById = new Map((components ?? []).map((c) => [c.id, c.calculation_type]));
    const overLimit = data.items.find(
      (item) => calculationTypeById.get(item.component_id) === "percent_of_basic" && item.value > 100,
    );
    if (overLimit) return { error: "A percentage-of-basic component can't exceed 100%." };
  }

  let structureId: string | undefined;

  if (editingStructureId) {
    const { data: updated, error } = await supabase
      .from("salary_structures")
      .update({ basic_salary: data.basic_salary, effective_from: asOf })
      .eq("id", editingStructureId)
      .eq("employee_id", employeeId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return { error: "Another salary structure already starts on that date." };
      return { error: error.message };
    }
    if (!updated) return { error: "Salary structure not found." };
    structureId = updated.id;
  } else {
    const { data: existing } = await supabase
      .from("salary_structures")
      .select("id")
      .eq("employee_id", employeeId)
      .eq("effective_from", asOf)
      .maybeSingle();

    structureId = existing?.id as string | undefined;

    if (structureId) {
      const { error } = await supabase
        .from("salary_structures")
        .update({ basic_salary: data.basic_salary })
        .eq("id", structureId);
      if (error) return { error: error.message };
    } else {
      const { data: created, error } = await supabase
        .from("salary_structures")
        .insert({
          company_id: companyId,
          employee_id: employeeId,
          basic_salary: data.basic_salary,
          effective_from: asOf,
        })
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505") return { error: "This salary was just updated elsewhere -- reload and try again." };
        return { error: error.message };
      }
      structureId = created.id;
    }
  }

  // Only replace items for the components this form actually submitted
  // (the company's *active* components) -- leaving untouched any item tied
  // to a component that's since been deactivated, rather than silently
  // dropping it just because an unrelated field on this structure changed.
  if (data.items.length > 0) {
    const componentIds = data.items.map((item) => item.component_id);

    const { error: deleteError } = await supabase
      .from("salary_structure_items")
      .delete()
      .eq("salary_structure_id", structureId)
      .in("component_id", componentIds);
    if (deleteError) return { error: deleteError.message };

    const { error: insertError } = await supabase.from("salary_structure_items").insert(
      data.items.map((item) => ({
        salary_structure_id: structureId,
        component_id: item.component_id,
        value: item.value,
      })),
    );
    if (insertError) return { error: insertError.message };
  }

  revalidatePath("/payroll/salary-structures");
  return { success: true };
}
