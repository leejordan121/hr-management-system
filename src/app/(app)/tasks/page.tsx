import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Task } from "@/lib/types/task";

import { MyTasksManager } from "./my-tasks-manager";

export type MyTaskRow = Task & {
  assigner: { full_name: string | null; email: string } | null;
  project: { name: string } | null;
};

export type SelectableProject = { id: string; name: string };

export default async function TasksPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: tasks }, { data: projects }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*, assigner:profiles!tasks_assigned_by_fkey(full_name, email), project:projects(name)")
      .eq("assignee_id", profile.id)
      .order("status")
      .order("due_date", { ascending: true, nullsFirst: false })
      .returns<MyTaskRow[]>(),
    supabase
      .from("projects")
      .select("id, name")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<SelectableProject[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/tasks")} />
      <div className="flex-1 p-6">
        <MyTasksManager tasks={tasks ?? []} selfId={profile.id} projects={projects ?? []} />
      </div>
    </>
  );
}
