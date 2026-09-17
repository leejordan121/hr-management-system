import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Company } from "@/lib/types/company";

import { CompaniesManager, type CompanyRow, type CompanySubscription } from "./companies-manager";

export default async function SuperAdminCompaniesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "super_admin") redirect("/");

  const supabase = await createClient();
  const [{ data: companies }, { data: subscriptions }, { data: profiles }] = await Promise.all([
    supabase
      .from("companies")
      .select("*")
      .order("created_at", { ascending: false })
      .returns<Company[]>(),
    supabase
      .from("company_subscriptions")
      .select("company_id, plan, status, trial_ends_at, created_at")
      .returns<CompanySubscription[]>(),
    // Just the FK column -- counted per company in JS below rather than
    // firing one query per company (getCompanyHeadcountStats does 4
    // queries each, meant for a single company's own dashboard, not a
    // platform-wide list).
    supabase.from("profiles").select("company_id"),
  ]);

  const subscriptionByCompanyId = new Map((subscriptions ?? []).map((s) => [s.company_id, s]));
  const employeeCountByCompanyId = new Map<string, number>();
  for (const row of profiles ?? []) {
    if (!row.company_id) continue;
    employeeCountByCompanyId.set(row.company_id, (employeeCountByCompanyId.get(row.company_id) ?? 0) + 1);
  }

  const rows: CompanyRow[] = (companies ?? []).map((company) => ({
    ...company,
    employeeCount: employeeCountByCompanyId.get(company.id) ?? 0,
    subscription: subscriptionByCompanyId.get(company.id) ?? null,
  }));

  return (
    <>
      <SiteHeader title={t("/super-admin/companies")} />
      <div className="flex-1 p-6">
        <CompaniesManager companies={rows} />
      </div>
    </>
  );
}
