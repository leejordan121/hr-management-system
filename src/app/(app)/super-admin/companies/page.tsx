import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Company } from "@/lib/types/company";
import type { CompanySubscription, PlanLimitCrossing } from "@/lib/types/subscription";

import { CompaniesManager, type CompanyRow } from "./companies-manager";

export default async function SuperAdminCompaniesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "super_admin") redirect("/");

  const supabase = await createClient();
  const [{ data: companies }, { data: subscriptions }, { data: profiles }, { data: crossings }] =
    await Promise.all([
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
      supabase
        .from("plan_limit_crossings")
        .select("company_id, plan, employee_count, employee_limit, crossed_at")
        .returns<PlanLimitCrossing[]>(),
    ]);

  const subscriptionByCompanyId = new Map((subscriptions ?? []).map((s) => [s.company_id, s]));
  const employeeCountByCompanyId = new Map<string, number>();
  for (const row of profiles ?? []) {
    if (!row.company_id) continue;
    employeeCountByCompanyId.set(row.company_id, (employeeCountByCompanyId.get(row.company_id) ?? 0) + 1);
  }
  // A company can have a crossing row for a plan it's since moved off of
  // (see migration 0075's "logged once per (company, plan)" note) -- only
  // the crossing matching the CURRENT plan is billing-relevant, so keep
  // just the latest one per company here and let the UI compare it against
  // the live subscription's plan itself.
  const crossingByCompanyId = new Map<string, PlanLimitCrossing>();
  for (const crossing of crossings ?? []) {
    const existing = crossingByCompanyId.get(crossing.company_id);
    if (!existing || crossing.crossed_at > existing.crossed_at) {
      crossingByCompanyId.set(crossing.company_id, crossing);
    }
  }

  const rows: CompanyRow[] = (companies ?? []).map((company) => ({
    ...company,
    employeeCount: employeeCountByCompanyId.get(company.id) ?? 0,
    subscription: subscriptionByCompanyId.get(company.id) ?? null,
    planLimitCrossing: crossingByCompanyId.get(company.id) ?? null,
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
