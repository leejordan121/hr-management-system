import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Offboarding } from "@/lib/types/offboarding";

import { TeamOffboardingManager } from "./team-offboarding-manager";

export type TeamOffboardingRow = Offboarding & {
  employee: { full_name: string | null; email: string; employee_number: string | null } | null;
  initiator: { full_name: string | null; email: string } | null;
};

export type AssignableEmployee = { id: string; full_name: string | null; email: string };

export default async function TeamOffboardingPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const supabase = await createClient();

  // RLS narrows this to the caller's own reports' cases for a manager, and to
  // the whole company for admin/HR -- same pattern as Team Tasks/Leave.
  const [{ data: cases }, { data: assignableEmployees }] = await Promise.all([
    supabase
      .from("offboardings")
      .select(
        "*, employee:profiles!offboardings_employee_id_fkey(full_name, email, employee_number), initiator:profiles!offboardings_initiated_by_fkey(full_name, email)",
      )
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<TeamOffboardingRow[]>(),
    isAdminOrHr
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("company_id", profile.company_id)
          .order("full_name")
          .returns<AssignableEmployee[]>()
      : supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("manager_id", profile.id)
          .order("full_name")
          .returns<AssignableEmployee[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/offboarding/team")} />
      <div className="flex-1 p-6">
        <TeamOffboardingManager
          cases={cases ?? []}
          assignableEmployees={assignableEmployees ?? []}
          selfId={profile.id}
          canManage={isAdminOrHr}
        />
      </div>
    </>
  );
}
