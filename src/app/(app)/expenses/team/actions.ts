"use server";

import { revalidatePath } from "next/cache";

import { decideApproval } from "@/lib/approval/decide-approval";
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

  const result = await decideApproval(
    "expense",
    expenseId,
    data.status,
    data.review_notes || null,
  );
  if ("error" in result) return result;

  revalidatePath("/expenses/team");
  revalidatePath("/expenses");
  revalidatePath("/approvals");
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
