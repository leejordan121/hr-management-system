"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { expenseSchema } from "@/lib/validations/expense";

export type ActionResult = { error: string } | { success: true };

const MAX_RECEIPT_SIZE = 10 * 1024 * 1024;

type SelfCheck =
  | { ok: true; profile: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>> }
  | { ok: false; error: string };

async function requireSelf(): Promise<SelfCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (!profile.company_id) return { ok: false, error: "No company assigned." };
  return { ok: true, profile };
}

export async function saveExpense(formData: FormData): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const id = formData.get("id");
  const submit = formData.get("submit") === "true";

  const parsed = expenseSchema.safeParse({
    category_id: formData.get("category_id"),
    amount: formData.get("amount"),
    expense_date: formData.get("expense_date"),
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: category } = await supabase
    .from("expense_categories")
    .select("id, is_active")
    .eq("id", data.category_id)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!category || !category.is_active) {
    return { error: "That category isn't available." };
  }

  let previousReceiptPath: string | null = null;
  if (typeof id === "string" && id) {
    const { data: existing } = await supabase
      .from("expenses")
      .select("id, status, receipt_path")
      .eq("id", id)
      .eq("employee_id", profile.id)
      .maybeSingle();

    if (!existing) return { error: "Expense not found." };
    if (existing.status !== "draft") {
      return { error: "Only a draft expense can be edited — withdraw it first." };
    }
    previousReceiptPath = existing.receipt_path;
  }

  const file = formData.get("receipt");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_RECEIPT_SIZE) {
    return { error: "Receipt must be under 10MB." };
  }

  let receiptPath: string | null = null;
  if (hasFile) {
    const ext = file.name.split(".").pop() ?? "pdf";
    const path = `${profile.company_id}/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("expense-receipts")
      .upload(path, file);
    if (uploadError) return { error: uploadError.message };
    receiptPath = path;
  }

  const status = submit ? "submitted" : "draft";
  const fields = {
    category_id: data.category_id,
    amount: data.amount,
    expense_date: data.expense_date,
    description: data.description || null,
    status,
  };

  const { error } =
    typeof id === "string" && id
      ? await supabase
          .from("expenses")
          .update({ ...fields, ...(receiptPath ? { receipt_path: receiptPath } : {}) })
          .eq("id", id)
      : await supabase.from("expenses").insert({
          ...fields,
          company_id: profile.company_id,
          employee_id: profile.id,
          receipt_path: receiptPath,
        });

  if (error) {
    if (receiptPath) {
      await supabase.storage.from("expense-receipts").remove([receiptPath]);
    }
    return { error: error.message };
  }

  // A new receipt replaced the old one -- remove the now-unreferenced file
  // instead of leaving it orphaned in storage.
  if (receiptPath && previousReceiptPath && previousReceiptPath !== receiptPath) {
    await supabase.storage.from("expense-receipts").remove([previousReceiptPath]);
  }

  revalidatePath("/expenses");
  revalidatePath("/expenses/team");
  revalidatePath("/");
  return { success: true };
}

export async function submitExpense(expenseId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("expenses")
    .select("id, status, expense_categories(is_active)")
    .eq("id", expenseId)
    .eq("employee_id", profile.id)
    .maybeSingle<{ id: string; status: string; expense_categories: { is_active: boolean } | null }>();

  if (!existing) return { error: "Expense not found." };
  if (existing.status !== "draft") {
    return { error: "Only a draft expense can be submitted." };
  }
  if (!existing.expense_categories?.is_active) {
    return { error: "That category isn't available — edit the expense to pick a different one." };
  }

  const { error } = await supabase
    .from("expenses")
    .update({ status: "submitted" })
    .eq("id", expenseId);

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/expenses/team");
  revalidatePath("/");
  return { success: true };
}

export async function withdrawExpense(expenseId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("expenses")
    .select("id, status")
    .eq("id", expenseId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Expense not found." };
  // A rejected claim also gets to go back to draft, same as a submitted
  // one -- otherwise there's no way to fix and resubmit it short of
  // recreating the whole thing from scratch.
  if (existing.status !== "submitted" && existing.status !== "rejected") {
    return { error: "Only a submitted or rejected expense can be withdrawn." };
  }

  const { error } = await supabase
    .from("expenses")
    .update({ status: "draft" })
    .eq("id", expenseId);

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/expenses/team");
  revalidatePath("/");
  return { success: true };
}

export async function deleteExpense(expenseId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("expenses")
    .select("id, status, receipt_path")
    .eq("id", expenseId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Expense not found." };
  if (existing.status !== "draft") {
    return { error: "Only a draft expense can be deleted." };
  }

  const { error } = await supabase.from("expenses").delete().eq("id", expenseId);
  if (error) return { error: error.message };

  if (existing.receipt_path) {
    await supabase.storage.from("expense-receipts").remove([existing.receipt_path]);
  }

  revalidatePath("/expenses");
  revalidatePath("/");
  return { success: true };
}

export async function getExpenseReceiptUrl(
  expenseId: string,
): Promise<{ error: string } | { url: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { data: expense } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", expenseId)
    .maybeSingle();

  if (!expense?.receipt_path) return { error: "No receipt on this expense." };

  const { data: signed, error } = await supabase.storage
    .from("expense-receipts")
    .createSignedUrl(expense.receipt_path, 60);

  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
