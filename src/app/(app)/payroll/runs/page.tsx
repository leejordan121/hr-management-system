import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { PayRun } from "@/lib/types/payroll";

import { PayRunsManager } from "./pay-runs-manager";

export default async function PayRunsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: payRuns }, { data: company }] = await Promise.all([
    supabase
      .from("pay_runs")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("period_start", { ascending: false })
      .returns<PayRun[]>(),
    supabase
      .from("companies")
      .select("currency, payroll_cutoff_day")
      .eq("id", profile.company_id)
      .maybeSingle(),
  ]);

  const payRunIds = (payRuns ?? []).map((run) => run.id);
  const { data: payslips } =
    payRunIds.length > 0
      ? await supabase.from("payslips").select("pay_run_id, net_pay").in("pay_run_id", payRunIds)
      : { data: [] as { pay_run_id: string; net_pay: number }[] };

  const summaryByRunId = new Map<string, { count: number; totalNetPay: number }>();
  for (const payslip of payslips ?? []) {
    const summary = summaryByRunId.get(payslip.pay_run_id) ?? { count: 0, totalNetPay: 0 };
    summary.count += 1;
    summary.totalNetPay += payslip.net_pay;
    summaryByRunId.set(payslip.pay_run_id, summary);
  }

  return (
    <>
      <SiteHeader title={t("/payroll/runs")} />
      <div className="flex-1 p-6">
        <PayRunsManager
          payRuns={payRuns ?? []}
          summaryByRunId={Object.fromEntries(summaryByRunId)}
          currency={company?.currency ?? "USD"}
          payrollCutoffDay={company?.payroll_cutoff_day ?? null}
        />
      </div>
    </>
  );
}
