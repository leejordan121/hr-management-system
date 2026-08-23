import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

// A plain "YYYY-MM-DD" calendar date parsed/advanced entirely in UTC, same
// reasoning as calculate.ts's parseIsoDateUtc/addDays -- avoids the result
// depending on the server process's local timezone.
function addMonthsUtc(dateStr: string, months: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

export type GeneratedInstallment = { installment_number: number; due_date: string; amount: number };

// Equal monthly installments, with the last one absorbing whatever cents
// don't divide evenly so the schedule always sums to exactly principal.
export function generateInstallmentSchedule(
  principal: number,
  installmentCount: number,
  startDate: string,
): { installmentAmount: number; installments: GeneratedInstallment[] } {
  const base = Math.floor((principal / installmentCount) * 100) / 100;
  const installments: GeneratedInstallment[] = [];
  let allocated = 0;
  for (let i = 1; i <= installmentCount; i++) {
    const isLast = i === installmentCount;
    const amount = isLast ? Math.round((principal - allocated) * 100) / 100 : base;
    installments.push({
      installment_number: i,
      due_date: addMonthsUtc(startDate, i - 1),
      amount,
    });
    allocated += amount;
  }
  return { installmentAmount: base, installments };
}

// Marks a loan 'completed' once none of its installments are left
// 'pending' -- used both when a pay run finalizes a deduction and when HR
// marks an installment paid manually, so completion is detected the same
// way regardless of how the last installment was settled. No-ops for a
// loan that's already closed (completed/cancelled).
export async function checkLoanCompletion(supabase: SupabaseServerClient, loanId: string): Promise<void> {
  const { data: installments } = await supabase
    .from("loan_installments")
    .select("status")
    .eq("loan_id", loanId);
  if (!installments || installments.length === 0) return;
  if (installments.some((i) => i.status === "pending")) return;

  await supabase
    .from("employee_loans")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", loanId)
    .eq("status", "active");
}
