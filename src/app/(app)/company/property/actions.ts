"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { companyPropertySchema } from "@/lib/validations/company-property";

export type ActionResult = { error: string } | { success: true };

function toFields(data: {
  name: string;
  category: string;
  description?: string;
  branch_id?: string;
  department_id?: string;
  vendor?: string;
  quantity: number;
  purchase_date?: string;
  purchase_cost?: number | string;
  warranty_expiry_date?: string;
  status: string;
  notes?: string;
}) {
  return {
    name: data.name,
    category: data.category,
    description: data.description || null,
    branch_id: data.branch_id || null,
    department_id: data.department_id || null,
    vendor: data.vendor || null,
    quantity: data.quantity,
    purchase_date: data.purchase_date || null,
    purchase_cost: data.purchase_cost === "" || data.purchase_cost === undefined ? null : Number(data.purchase_cost),
    warranty_expiry_date: data.warranty_expiry_date || null,
    status: data.status,
    notes: data.notes || null,
  };
}

export async function createCompanyProperty(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = companyPropertySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("company_property").insert({
    company_id: check.companyId,
    ...toFields(parsed.data),
  });
  if (error) return { error: error.message };

  revalidatePath("/company/property");
  return { success: true };
}

export async function updateCompanyProperty(propertyId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = companyPropertySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("company_property")
    .update(toFields(parsed.data))
    .eq("id", propertyId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath("/company/property");
  return { success: true };
}

export async function deleteCompanyProperty(propertyId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("company_property")
    .delete()
    .eq("id", propertyId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath("/company/property");
  return { success: true };
}
