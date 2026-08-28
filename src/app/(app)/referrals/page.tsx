import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeReferral } from "@/lib/types/referral";

import { MyReferralsManager } from "./my-referrals-manager";

export type MyReferralRow = EmployeeReferral & {
  job_positions: { title: string } | null;
  candidates: { status: string } | null;
};

export type SelectablePosition = { id: string; title: string };

export default async function ReferralsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();

  const [{ data: referrals }, { data: positions }] = await Promise.all([
    supabase
      .from("employee_referrals")
      .select("*, job_positions(title), candidates(status)")
      .eq("referrer_id", profile.id)
      .order("created_at", { ascending: false })
      .returns<MyReferralRow[]>(),
    supabase
      .from("job_positions")
      .select("id, title")
      .eq("company_id", profile.company_id)
      .eq("is_active", true)
      .order("title")
      .returns<SelectablePosition[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/referrals")} />
      <div className="flex-1 p-6">
        <MyReferralsManager referrals={referrals ?? []} positions={positions ?? []} />
      </div>
    </>
  );
}
