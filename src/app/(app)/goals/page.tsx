import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Goal } from "@/lib/types/goal";

import { MyGoalsManager } from "./my-goals-manager";

export type MyGoalRow = Goal & {
  assigner: { full_name: string | null; email: string } | null;
};

export default async function GoalsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: goals } = await supabase
    .from("goals")
    .select("*, assigner:profiles!goals_assigned_by_fkey(full_name, email)")
    .eq("employee_id", profile.id)
    .order("status")
    .order("deadline", { ascending: true, nullsFirst: false })
    .returns<MyGoalRow[]>();

  return (
    <>
      <SiteHeader title={t("/goals")} />
      <div className="flex-1 p-6">
        <MyGoalsManager goals={goals ?? []} selfId={profile.id} />
      </div>
    </>
  );
}
