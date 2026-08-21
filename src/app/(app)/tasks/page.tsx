import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Task } from "@/lib/types/task";

import { MyTasksManager } from "./my-tasks-manager";

export type MyTaskRow = Task & {
  assigner: { full_name: string | null; email: string } | null;
};

export default async function TasksPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: tasks } = await supabase
    .from("tasks")
    .select("*, assigner:profiles!tasks_assigned_by_fkey(full_name, email)")
    .eq("assignee_id", profile.id)
    .order("status")
    .order("due_date", { ascending: true, nullsFirst: false })
    .returns<MyTaskRow[]>();

  return (
    <>
      <SiteHeader title="My Tasks" />
      <div className="flex-1 p-6">
        <MyTasksManager tasks={tasks ?? []} selfId={profile.id} />
      </div>
    </>
  );
}
