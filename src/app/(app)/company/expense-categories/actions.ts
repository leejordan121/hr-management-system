"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { expenseCategorySchema } from "@/lib/validations/expense";

export type ActionResult = { error: string } | { success: true };

export async function createExpenseCategory(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = expenseCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("expense_categories").insert({
    company_id: check.companyId,
    name: data.name,
    is_active: data.is_active,
  });

  if (error) {
    if (error.code === "23505") return { error: "A category with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/expense-categories");
  return { success: true };
}

export async function updateExpenseCategory(
  categoryId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = expenseCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("expense_categories")
    .update({ name: data.name, is_active: data.is_active })
    .eq("id", categoryId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) {
    if (error.code === "23505") return { error: "A category with that name already exists." };
    return { error: error.message };
  }
  if (!updated || updated.length === 0) return { error: "Category not found." };

  revalidatePath("/company/expense-categories");
  return { success: true };
}

export async function deleteExpenseCategory(categoryId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("expense_categories")
    .delete()
    .eq("id", categoryId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) {
    if (error.code === "23503") {
      return {
        error: "This category has expenses on record — deactivate it instead of deleting.",
      };
    }
    return { error: error.message };
  }
  if (!deleted || deleted.length === 0) return { error: "Category not found." };

  revalidatePath("/company/expense-categories");
  return { success: true };
}
