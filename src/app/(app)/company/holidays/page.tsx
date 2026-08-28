import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import type { Holiday } from "@/lib/types/holiday";

import { HolidaysManager } from "./holidays-manager";

export default async function HolidaysPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: holidays }, { data: branches }, { data: departments }] =
    await Promise.all([
      supabase
        .from("holidays")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("date")
        .returns<Holiday[]>(),
      supabase
        .from("branches")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Branch[]>(),
      supabase
        .from("departments")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Department[]>(),
    ]);

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title={t("/company/holidays")} />
      <div className="flex-1 p-6">
        <HolidaysManager
          companyId={profile.company_id}
          holidays={holidays ?? []}
          branches={branches ?? []}
          departments={departments ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
