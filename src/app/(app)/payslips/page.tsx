import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Payslip, PayslipItem } from "@/lib/types/payroll";

import { MyPayslipsManager } from "./my-payslips-manager";

export type PayslipRow = Payslip & {
  pay_runs: { period_start: string; period_end: string; status: string } | null;
};

export default async function PayslipsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: payslips }, { data: company }] = await Promise.all([
    supabase
      .from("payslips")
      .select("*, pay_runs(period_start, period_end, status)")
      .eq("employee_id", profile.id)
      .order("created_at", { ascending: false })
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
      <SiteHeader title={t("/payslips")} />
      <div className="flex-1 p-6">
        <MyPayslipsManager
          payslips={payslips ?? []}
          itemsByPayslipId={Object.fromEntries(itemsByPayslipId)}
          currency={company?.currency ?? "USD"}
        />
      </div>
    </>
  );
}
