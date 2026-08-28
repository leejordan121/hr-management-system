import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeReferral } from "@/lib/types/referral";

import { ReferralsReviewManager } from "./referrals-review-manager";

export type ReviewReferralRow = EmployeeReferral & {
  referrer: { full_name: string | null; email: string } | null;
  job_positions: { title: string } | null;
};

export default async function ReferralsReviewPage() {
  const t = await getTranslations("pageTitles");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();
  const { data: referrals } = await supabase
    .from("employee_referrals")
    .select(
      "*, referrer:profiles!employee_referrals_referrer_id_fkey(full_name, email), job_positions(title)",
    )
    .eq("company_id", check.companyId)
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<ReviewReferralRow[]>();

  return (
    <>
      <SiteHeader title={t("/recruitment/referrals")} />
      <div className="flex-1 p-6">
        <ReferralsReviewManager referrals={referrals ?? []} />
      </div>
    </>
  );
}
