import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { PAYROLL_ELIGIBLE_STATUSES } from "@/lib/types/payroll";
import type { EmployeeLoan, LoanInstallment } from "@/lib/types/loan";

import { LoansManager } from "./loans-manager";

export type LoanEmployee = { id: string; full_name: string | null; email: string };

export default async function LoansPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: employees }, { data: loans }, { data: company }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("company_id", profile.company_id)
      .in("employee_status", PAYROLL_ELIGIBLE_STATUSES)
      .order("full_name")
      .returns<LoanEmployee[]>(),
    supabase
      .from("employee_loans")
      .select("*, employees:profiles!employee_loans_employee_id_fkey(full_name, email)")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false }),
    supabase.from("companies").select("currency").eq("id", profile.company_id).maybeSingle(),
  ]);

  const loanIds = (loans ?? []).map((l) => l.id);
  const { data: installments } =
    loanIds.length > 0
      ? await supabase
          .from("loan_installments")
          .select("*")
          .in("loan_id", loanIds)
          .order("installment_number")
          .returns<LoanInstallment[]>()
      : { data: [] as LoanInstallment[] };

  const installmentsByLoanId = new Map<string, LoanInstallment[]>();
  for (const installment of installments ?? []) {
    const list = installmentsByLoanId.get(installment.loan_id) ?? [];
    list.push(installment);
    installmentsByLoanId.set(installment.loan_id, list);
  }

  return (
    <>
      <SiteHeader title={t("/payroll/loans")} />
      <div className="flex-1 p-6">
        <LoansManager
          employees={employees ?? []}
          loans={(loans ?? []) as (EmployeeLoan & { employees: { full_name: string | null; email: string } | null })[]}
          installmentsByLoanId={Object.fromEntries(installmentsByLoanId)}
          currency={company?.currency ?? "USD"}
        />
      </div>
    </>
  );
}
