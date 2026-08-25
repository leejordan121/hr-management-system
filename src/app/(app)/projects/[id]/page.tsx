import { notFound, redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Project, ProjectMember } from "@/lib/types/project";
import type { TaskPriority, TaskStatus } from "@/lib/types/task";

import { ProjectDetail } from "./project-detail";

export type ProjectMemberRow = ProjectMember & {
  employee: { full_name: string | null; email: string } | null;
};

export type ProjectTaskRow = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: { full_name: string | null; email: string } | null;
};

export type AssignableEmployee = { id: string; full_name: string | null; email: string };

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("*, owner:profiles!projects_owner_id_fkey(full_name, email)")
    .eq("id", id)
    .maybeSingle<Project & { owner: { full_name: string | null; email: string } | null }>();

  if (!project) notFound();

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const canManage = isAdminOrHr || project.owner_id === profile.id;

  const [{ data: members }, { data: tasks }, { data: employees }] = await Promise.all([
    supabase
      .from("project_members")
      .select("*, employee:profiles!project_members_employee_id_fkey(full_name, email)")
      .eq("project_id", id)
      .order("added_at")
      .returns<ProjectMemberRow[]>(),
    supabase
      .from("tasks")
      .select("id, title, status, priority, assignee:profiles!tasks_assignee_id_fkey(full_name, email)")
      .eq("project_id", id)
      .order("status")
      .returns<ProjectTaskRow[]>(),
    canManage
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("company_id", profile.company_id)
          .order("full_name")
          .returns<AssignableEmployee[]>()
      : Promise.resolve({ data: null }),
  ]);

  const taskIds = (tasks ?? []).map((t) => t.id);
  let totalHours = 0;
  if (taskIds.length > 0) {
    const { data: entries } = await supabase
      .from("time_entries")
      .select("hours")
      .in("task_id", taskIds)
      .in("status", ["submitted", "approved"]);
    totalHours = (entries ?? []).reduce((sum, e) => sum + Number(e.hours), 0);
  }

  return (
    <>
      <SiteHeader title={project.name} />
      <div className="flex-1 p-6">
        <ProjectDetail
          project={project}
          members={members ?? []}
          tasks={tasks ?? []}
          totalHours={totalHours}
          canManage={canManage}
          isAdminOrHr={isAdminOrHr}
          employees={employees ?? []}
        />
      </div>
    </>
  );
}
