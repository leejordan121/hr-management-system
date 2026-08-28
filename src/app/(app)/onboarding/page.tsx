import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Onboarding } from "@/lib/types/onboarding";

import { OnboardingTrackingManager } from "./onboarding-tracking-manager";

export type OnboardingListRow = Onboarding & {
  employee: { id: string; full_name: string | null; email: string; joining_date: string | null } | null;
};

export default async function OnboardingPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: onboardings } = await supabase
    .from("onboardings")
    .select(
      "*, employee:profiles!onboardings_employee_id_fkey(id, full_name, email, joining_date)",
    )
    .eq("company_id", profile.company_id)
    .eq("status", "in_progress")
    .order("created_at", { ascending: false })
    .returns<OnboardingListRow[]>();

  return (
    <>
      <SiteHeader title={t("/onboarding")} />
      <div className="flex-1 p-6">
        <OnboardingTrackingManager rows={onboardings ?? []} />
      </div>
    </>
  );
}
