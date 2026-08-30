import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { BenefitClaim } from "@/lib/types/benefit";

import { BenefitClaimsReviewManager } from "./benefit-claims-review-manager";

export type ReviewClaimRow = BenefitClaim & {
  employee: { full_name: string | null; email: string; employee_number: string | null } | null;
  benefit_enrollments: { benefit_plans: { name: string; annual_limit: number | null } | null } | null;
};

export default async function BenefitClaimsReviewPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: claims } = await supabase
    .from("benefit_claims")
    .select(
      "*, employee:profiles!benefit_claims_employee_id_fkey(full_name, email, employee_number), benefit_enrollments(benefit_plans(name, annual_limit))",
    )
    .eq("company_id", profile.company_id)
    .order("status", { ascending: true })
    .order("claim_date", { ascending: false })
    .returns<ReviewClaimRow[]>();

  // Approved-so-far per enrollment, so the reviewer can see how close a new
  // claim would push the employee to their plan's annual_limit.
  const { data: approvedClaims } = await supabase
    .from("benefit_claims")
    .select("enrollment_id, amount")
    .eq("company_id", profile.company_id)
    .eq("status", "approved");

  const approvedByEnrollment = new Map<string, number>();
  for (const c of approvedClaims ?? []) {
    approvedByEnrollment.set(c.enrollment_id, (approvedByEnrollment.get(c.enrollment_id) ?? 0) + Number(c.amount));
  }

  return (
    <>
      <SiteHeader title={t("/benefits/review")} />
      <div className="flex-1 p-6">
        <BenefitClaimsReviewManager
          claims={claims ?? []}
          approvedByEnrollment={Object.fromEntries(approvedByEnrollment)}
        />
      </div>
    </>
  );
}
