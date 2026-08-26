"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { checkLoanCompletion, generateInstallmentSchedule } from "@/lib/payroll/loans";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { loanSchema } from "@/lib/validations/loan";

export type ActionResult = { error: string } | { success: true };

export async function createLoan(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { companyId } = check;

  const parsed = loanSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: employee } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", data.employee_id)
    .eq("company_id", companyId)
    .maybeSingle();
  if (!employee) return { error: "Employee not found." };

  const { installmentAmount, installments } = generateInstallmentSchedule(
    data.principal_amount,
    data.installment_count,
    data.start_date,
  );

  const { data: currentStructure } = await supabase
    .from("salary_structures")
    .select("basic_salary")
    .eq("employee_id", data.employee_id)
    .lte("effective_from", data.start_date)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (currentStructure && installmentAmount > currentStructure.basic_salary) {
    return {
      error: "The installment amount exceeds this employee's basic salary -- reduce the loan amount or spread it over more installments.",
    };
  }

  const actingProfile = await getCurrentProfile();
  const { data: loan, error: loanError } = await supabase
    .from("employee_loans")
    .insert({
      company_id: companyId,
      employee_id: data.employee_id,
      loan_type: data.loan_type,
      principal_amount: data.principal_amount,
      installment_count: data.installment_count,
      installment_amount: installmentAmount,
      start_date: data.start_date,
      reason: data.reason || null,
      approved_by: actingProfile?.id ?? null,
    })
    .select("id")
    .single();
  if (loanError) return { error: loanError.message };

  const { error: installmentsError } = await supabase.from("loan_installments").insert(
    installments.map((installment) => ({
      loan_id: loan.id,
      installment_number: installment.installment_number,
      due_date: installment.due_date,
      amount: installment.amount,
    })),
  );
  if (installmentsError) return { error: installmentsError.message };

  revalidatePath("/payroll/loans");
  revalidatePath(`/employees/${data.employee_id}`);
  return { success: true };
}

async function requireLoan(loanId: string) {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { ok: false as const, error: check.error };

  const supabase = await createClient();
  const { data: loan } = await supabase
    .from("employee_loans")
    .select("id, employee_id, status")
    .eq("id", loanId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!loan) return { ok: false as const, error: "Loan not found." };

  return { ok: true as const, supabase, loan };
}

export async function cancelLoan(loanId: string): Promise<ActionResult> {
  const check = await requireLoan(loanId);
  if (!check.ok) return { error: check.error };
  const { supabase, loan } = check;

  if (loan.status !== "active") return { error: "Only an active loan can be cancelled." };

  const { error: loanError } = await supabase
    .from("employee_loans")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", loanId);
  if (loanError) return { error: loanError.message };

  const { error: installmentsError } = await supabase
    .from("loan_installments")
    .update({ status: "waived" })
    .eq("loan_id", loanId)
    .eq("status", "pending");
  if (installmentsError) return { error: installmentsError.message };

  revalidatePath("/payroll/loans");
  revalidatePath(`/employees/${loan.employee_id}`);
  return { success: true };
}

export async function markInstallmentPaidManually(installmentId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: installment } = await supabase
    .from("loan_installments")
    .select("id, loan_id, status, employee_loans!inner(company_id, employee_id)")
    .eq("id", installmentId)
    .eq("employee_loans.company_id", check.companyId)
    .maybeSingle();
  if (!installment) return { error: "Installment not found." };
  if (installment.status !== "pending") return { error: "This installment isn't pending." };

  const { error } = await supabase
    .from("loan_installments")
    .update({ status: "paid_manually", paid_at: new Date().toISOString() })
    .eq("id", installmentId);
  if (error) return { error: error.message };

  await checkLoanCompletion(supabase, installment.loan_id);

  const employeeId = (installment.employee_loans as unknown as { employee_id: string }).employee_id;
  revalidatePath("/payroll/loans");
  if (employeeId) revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}
