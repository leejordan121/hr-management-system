import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { AttendancePolicy } from "@/lib/types/attendance-policy";

import { AttendancePolicyManager } from "./attendance-policy-manager";

export default async function AttendancePolicyPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: policies }, { data: shifts }] = await Promise.all([
    supabase
      .from("attendance_policies")
      .select("*")
      .eq("company_id", profile.company_id)
      .returns<AttendancePolicy[]>(),
    supabase
      .from("shifts")
      .select("id, name")
      .eq("company_id", profile.company_id)
      .order("name"),
  ]);

  return (
    <>
      <SiteHeader title={t("/company/attendance-policy")} />
      <div className="flex-1 p-6">
        <AttendancePolicyManager policies={policies ?? []} shifts={shifts ?? []} />
      </div>
    </>
  );
}
