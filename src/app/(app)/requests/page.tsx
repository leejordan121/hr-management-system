import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeRequest } from "@/lib/types/employee-request";

import { MyRequestsManager } from "./my-requests-manager";

export default async function RequestsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("employee_requests")
    .select("*")
    .eq("employee_id", profile.id)
    .order("created_at", { ascending: false })
    .returns<EmployeeRequest[]>();

  return (
    <>
      <SiteHeader title={t("/requests")} />
      <div className="flex-1 p-6">
        <MyRequestsManager requests={requests ?? []} />
      </div>
    </>
  );
}
