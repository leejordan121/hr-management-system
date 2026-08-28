import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { BenefitClaim, BenefitEnrollment, BenefitPlan } from "@/lib/types/benefit";

import { MyBenefitsManager } from "./my-benefits-manager";

export default async function BenefitsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();

  const [{ data: plans }, { data: enrollments }, { data: claims }] = await Promise.all([
    supabase
      .from("benefit_plans")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("status", "active")
      .order("name")
      .returns<BenefitPlan[]>(),
    supabase
      .from("benefit_enrollments")
      .select("*")
      .eq("employee_id", profile.id)
      .neq("status", "terminated")
      .returns<BenefitEnrollment[]>(),
    supabase
      .from("benefit_claims")
      .select("*")
      .eq("employee_id", profile.id)
      .order("claim_date", { ascending: false })
      .returns<BenefitClaim[]>(),
  ]);

  // Approved usage counts toward the running total shown against each
  // plan's annual_limit; draft/submitted/rejected claims don't yet (or
  // never will).
  const usedByEnrollment = new Map<string, number>();
  for (const c of claims ?? []) {
    if (c.status === "approved") {
      usedByEnrollment.set(c.enrollment_id, (usedByEnrollment.get(c.enrollment_id) ?? 0) + Number(c.amount));
    }
  }

  return (
    <>
      <SiteHeader title={t("/benefits")} />
      <div className="flex-1 p-6">
        <MyBenefitsManager
          plans={plans ?? []}
          enrollments={enrollments ?? []}
          claims={claims ?? []}
          usedByEnrollment={Object.fromEntries(usedByEnrollment)}
        />
      </div>
    </>
  );
}
