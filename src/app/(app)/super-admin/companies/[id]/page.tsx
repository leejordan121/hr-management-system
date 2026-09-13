import { notFound, redirect } from "next/navigation";

import { CompanyProfileForm } from "@/app/(app)/company/profile/company-profile-form";
import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Company } from "@/lib/types/company";

import { SubscriptionPanel, type CompanySubscriptionRow } from "./subscription-panel";

export default async function SuperAdminCompanyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "super_admin") redirect("/");

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("id", id)
    .single<Company>();

  if (!company) notFound();

  const { data: subscription } = await supabase
    .from("company_subscriptions")
    .select("company_id, plan, status, trial_ends_at")
    .eq("company_id", id)
    .maybeSingle<CompanySubscriptionRow>();

  return (
    <>
      <SiteHeader title={company.name} />
      <div className="flex-1 space-y-6 p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <SubscriptionPanel subscription={subscription} />
          <CompanyProfileForm company={company} readOnly={false} />
        </div>
      </div>
    </>
  );
}
