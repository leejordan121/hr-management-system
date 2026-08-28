import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { LeaveType } from "@/lib/types/leave";

import { LeaveTypesManager } from "./leave-types-manager";

export default async function LeaveTypesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: leaveTypes } = await supabase
    .from("leave_types")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("name")
    .returns<LeaveType[]>();

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title={t("/company/leave-types")} />
      <div className="flex-1 p-6">
        <LeaveTypesManager
          companyId={profile.company_id}
          leaveTypes={leaveTypes ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
