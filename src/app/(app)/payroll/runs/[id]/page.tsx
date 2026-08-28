import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { PayRun, Payslip, PayslipItem } from "@/lib/types/payroll";

import { PayRunDetail } from "./pay-run-detail";

type PayslipRow = Payslip & { profiles: { full_name: string | null; email: string } | null };

export default async function PayRunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: payRun } = await supabase
    .from("pay_runs")
    .select("*")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .maybeSingle<PayRun>();

  if (!payRun) notFound();

  const [{ data: payslips }, { data: company }] = await Promise.all([
    supabase
      .from("payslips")
      .select("*, profiles!payslips_employee_id_fkey(full_name, email)")
      .eq("pay_run_id", id)
      .order("created_at")
      .returns<PayslipRow[]>(),
    supabase.from("companies").select("currency").eq("id", profile.company_id).maybeSingle(),
  ]);

  const payslipIds = (payslips ?? []).map((p) => p.id);
  const { data: items } =
    payslipIds.length > 0
      ? await supabase
          .from("payslip_items")
          .select("*")
          .in("payslip_id", payslipIds)
          .returns<PayslipItem[]>()
      : { data: [] as PayslipItem[] };

  const itemsByPayslipId = new Map<string, PayslipItem[]>();
  for (const item of items ?? []) {
    const list = itemsByPayslipId.get(item.payslip_id) ?? [];
    list.push(item);
    itemsByPayslipId.set(item.payslip_id, list);
  }

  return (
    <>
      <SiteHeader title={t("/payroll/runs/[id]")} />
      <div className="flex-1 p-6">
        <PayRunDetail
          payRun={payRun}
          payslips={payslips ?? []}
          itemsByPayslipId={Object.fromEntries(itemsByPayslipId)}
          currency={company?.currency ?? "USD"}
        />
      </div>
    </>
  );
}
