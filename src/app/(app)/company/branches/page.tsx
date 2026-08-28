import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch } from "@/lib/types/company";

import { BranchesManager } from "./branches-manager";

export default async function BranchesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: branches } = await supabase
    .from("branches")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("name")
    .returns<Branch[]>();

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title={t("/company/branches")} />
      <div className="flex-1 p-6">
        <BranchesManager
          companyId={profile.company_id}
          branches={branches ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
