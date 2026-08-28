import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Goal } from "@/lib/types/goal";

import { TeamGoalsManager } from "./team-goals-manager";

export type TeamGoalRow = Goal & {
  employee: { full_name: string | null; email: string } | null;
};

export type AssignableEmployee = { id: string; full_name: string | null; email: string };

export default async function TeamGoalsPage() {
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

  const [{ data: goals }, { data: assignableEmployees }] = await Promise.all([
    supabase
      .from("goals")
      .select("*, employee:profiles!goals_employee_id_fkey(full_name, email)")
      .eq("company_id", profile.company_id)
      // Goals you set for yourself belong on "My Goals", not here.
      .neq("employee_id", profile.id)
      .order("status")
      .order("deadline", { ascending: true, nullsFirst: false })
      .returns<TeamGoalRow[]>(),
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
      <SiteHeader title={t("/goals/team")} />
      <div className="flex-1 p-6">
        <TeamGoalsManager
          goals={goals ?? []}
          assignableEmployees={assignableEmployees ?? []}
          selfId={profile.id}
          canManageAll={isAdminOrHr}
        />
      </div>
    </>
  );
}
