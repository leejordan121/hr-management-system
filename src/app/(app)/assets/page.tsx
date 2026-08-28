import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import { AssetsManager, type EmployeeAssetRow } from "../employees/[id]/assets-manager";

export default async function MyAssetsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: assignments } = await supabase
    .from("asset_assignments")
    .select("*, company_assets(*)")
    .eq("employee_id", profile.id)
    .order("assigned_date", { ascending: false })
    .returns<EmployeeAssetRow[]>();

  return (
    <>
      <SiteHeader title={t("/assets")} />
      <div className="flex-1 p-6">
        <AssetsManager assignments={assignments ?? []} />
      </div>
    </>
  );
}
