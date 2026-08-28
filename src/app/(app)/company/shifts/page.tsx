import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Shift } from "@/lib/types/shift";

import { ShiftsManager } from "./shifts-manager";

export default async function ShiftsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: shifts } = await supabase
    .from("shifts")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("name")
    .returns<Shift[]>();

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title={t("/company/shifts")} />
      <div className="flex-1 p-6">
        <ShiftsManager
          companyId={profile.company_id}
          shifts={shifts ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
