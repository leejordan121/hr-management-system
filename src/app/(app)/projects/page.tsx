import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Project } from "@/lib/types/project";

import { ProjectsManager } from "./projects-manager";

export type ProjectRow = Project & {
  owner: { full_name: string | null; email: string } | null;
  member_count: number;
};

export type AssignableEmployee = { id: string; full_name: string | null; email: string };

export default async function ProjectsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const supabase = await createClient();

  const [{ data: projects }, { data: members }, { data: employees }] = await Promise.all([
    supabase
      .from("projects")
      .select("*, owner:profiles!projects_owner_id_fkey(full_name, email)")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<(Project & { owner: { full_name: string | null; email: string } | null })[]>(),
    supabase.from("project_members").select("project_id"),
    isAdminOrHr
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("company_id", profile.company_id)
          .order("full_name")
          .returns<AssignableEmployee[]>()
      : Promise.resolve({ data: null }),
  ]);

  const memberCounts = new Map<string, number>();
  for (const m of members ?? []) {
    memberCounts.set(m.project_id, (memberCounts.get(m.project_id) ?? 0) + 1);
  }

  const rows: ProjectRow[] = (projects ?? []).map((p) => ({
    ...p,
    member_count: memberCounts.get(p.id) ?? 0,
  }));

  return (
    <>
      <SiteHeader title={t("/projects")} />
      <div className="flex-1 p-6">
        <ProjectsManager
          projects={rows}
          selfId={profile.id}
          isAdminOrHr={isAdminOrHr}
          employees={employees ?? []}
        />
      </div>
    </>
  );
}
