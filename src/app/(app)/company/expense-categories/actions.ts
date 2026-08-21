"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { expenseCategorySchema } from "@/lib/validations/expense";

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
      error: "You don't have permission to manage expense categories.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createExpenseCategory(
  companyId: string,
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
  const { error } = await supabase.from("expense_categories").insert({
    company_id: companyId,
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
