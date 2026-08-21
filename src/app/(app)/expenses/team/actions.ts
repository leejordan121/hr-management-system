"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { expenseReviewSchema } from "@/lib/validations/expense";

export type ActionResult = { error: string } | { success: true };

export async function reviewExpense(
  expenseId: string,
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };
  if (!profile.company_id) return { error: "No company assigned." };

  const parsed = expenseReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: expense } = await supabase
    .from("expenses")
    .select("id, status, employee_id, profiles!expenses_employee_id_fkey(manager_id)")
    .eq("id", expenseId)
    .eq("company_id", profile.company_id)
    .maybeSingle<{
      id: string;
      status: string;
      employee_id: string;
      profiles: { manager_id: string | null } | null;
    }>();

  if (!expense) return { error: "Expense not found." };
  if (expense.status !== "submitted") {
    return { error: "This expense has already been reviewed." };
  }

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const isManagerOfRecord = expense.profiles?.manager_id === profile.id;
  if (!isAdminOrHr && !isManagerOfRecord) {
    return { error: "You don't have permission to review this expense." };
  }

  const { error } = await supabase
    .from("expenses")
    .update({
      status: data.status,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
      review_notes: data.review_notes || null,
    })
    .eq("id", expenseId);

  if (error) return { error: error.message };

  revalidatePath("/expenses/team");
  revalidatePath("/expenses");
  revalidatePath("/");
  return { success: true };
}

export async function markExpensePaid(expenseId: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    return { error: "Only HR/Admin can mark an expense as paid." };
  }
  if (!profile.company_id) return { error: "No company assigned." };

  const supabase = await createClient();
  const { data: expense } = await supabase
    .from("expenses")
    .select("id, status")
    .eq("id", expenseId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!expense) return { error: "Expense not found." };
  if (expense.status !== "approved") {
    return { error: "Only an approved expense can be marked as paid." };
  }

  const { error } = await supabase
    .from("expenses")
    .update({ status: "paid" })
    .eq("id", expenseId);

  if (error) return { error: error.message };

  revalidatePath("/expenses/team");
  revalidatePath("/expenses");
  return { success: true };
}
