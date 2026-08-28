import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Offboarding } from "@/lib/types/offboarding";

import { MyOffboardingManager } from "./my-offboarding-manager";

export default async function OffboardingPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: cases } = await supabase
    .from("offboardings")
    .select("*")
    .eq("employee_id", profile.id)
    .order("created_at", { ascending: false })
    .returns<Offboarding[]>();

  return (
    <>
      <SiteHeader title={t("/offboarding")} />
      <div className="flex-1 p-6">
        <MyOffboardingManager cases={cases ?? []} selfId={profile.id} />
      </div>
    </>
  );
}
