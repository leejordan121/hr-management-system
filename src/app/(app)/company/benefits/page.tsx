import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { BenefitEnrollment, BenefitPlan } from "@/lib/types/benefit";

import { BenefitsManager } from "./benefits-manager";

export type EnrollmentRow = BenefitEnrollment & {
  employee: { full_name: string | null; email: string } | null;
  plan: { name: string; annual_limit: number | null } | null;
};

export type SelectableEmployee = { id: string; full_name: string | null; email: string };

export default async function CompanyBenefitsPage() {
  const t = await getTranslations("pageTitles");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();

  const [{ data: plans }, { data: enrollments }, { data: employees }, { data: approvedClaims }] =
    await Promise.all([
      supabase
        .from("benefit_plans")
        .select("*")
        .eq("company_id", check.companyId)
        .order("created_at", { ascending: false })
        .returns<BenefitPlan[]>(),
      supabase
        .from("benefit_enrollments")
        .select("*, employee:profiles!benefit_enrollments_employee_id_fkey(full_name, email), plan:benefit_plans(name, annual_limit)")
        .order("created_at", { ascending: false })
        .returns<EnrollmentRow[]>(),
      supabase
        .from("profiles")
        .select("id, full_name, email")
        .eq("company_id", check.companyId)
        .order("full_name")
        .returns<SelectableEmployee[]>(),
      supabase
        .from("benefit_claims")
        .select("enrollment_id, amount")
        .eq("company_id", check.companyId)
        .eq("status", "approved"),
    ]);

  const usedByEnrollment = new Map<string, number>();
  for (const c of approvedClaims ?? []) {
    usedByEnrollment.set(c.enrollment_id, (usedByEnrollment.get(c.enrollment_id) ?? 0) + Number(c.amount));
  }

  return (
    <>
      <SiteHeader title={t("/company/benefits")} />
      <div className="flex-1 p-6">
        <BenefitsManager
          plans={plans ?? []}
          enrollments={enrollments ?? []}
          employees={employees ?? []}
          usedByEnrollment={Object.fromEntries(usedByEnrollment)}
        />
      </div>
    </>
  );
}
