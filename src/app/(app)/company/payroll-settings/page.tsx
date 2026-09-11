import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import { PayrollSettingsManager } from "./payroll-settings-manager";

export default async function PayrollSettingsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("payroll_cutoff_day")
    .eq("id", profile.company_id)
    .single();

  return (
    <>
      <SiteHeader title={t("/company/payroll-settings")} />
      <div className="flex-1 p-6">
        <PayrollSettingsManager initialCutoffDay={company?.payroll_cutoff_day ?? null} />
      </div>
    </>
  );
}
