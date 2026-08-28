import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Task } from "@/lib/types/task";

import { TeamTasksManager } from "./team-tasks-manager";

export type TeamTaskRow = Task & {
  assignee: { full_name: string | null; email: string } | null;
  project: { name: string } | null;
};

export type AssignableEmployee = { id: string; full_name: string | null; email: string };

export type SelectableProject = { id: string; name: string };

export default async function TeamTasksPage() {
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

  // RLS narrows this to the caller's own reports' tasks (plus anything they
  // assigned) for a manager, and to the whole company for admin/HR -- same
  // pattern as Team Leave/Expenses.
  const [{ data: tasks }, { data: assignableEmployees }, { data: projects }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*, assignee:profiles!tasks_assignee_id_fkey(full_name, email), project:projects(name)")
      .eq("company_id", profile.company_id)
      // Tasks you assigned to yourself belong on "My Tasks", not here --
      // this view is about the team, not the manager's own workload.
      .neq("assignee_id", profile.id)
      .order("status")
      .order("due_date", { ascending: true, nullsFirst: false })
      .returns<TeamTaskRow[]>(),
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
    supabase
      .from("projects")
      .select("id, name")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<SelectableProject[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/tasks/team")} />
      <div className="flex-1 p-6">
        <TeamTasksManager
          tasks={tasks ?? []}
          assignableEmployees={assignableEmployees ?? []}
          selfId={profile.id}
          canManageAll={isAdminOrHr}
          projects={projects ?? []}
        />
      </div>
    </>
  );
}
