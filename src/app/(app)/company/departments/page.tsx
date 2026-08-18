import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";

import { DepartmentsManager } from "./departments-manager";

export default async function DepartmentsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: departments }, { data: branches }, { data: people }] =
    await Promise.all([
      supabase
        .from("departments")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Department[]>(),
      supabase
        .from("branches")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Branch[]>(),
      supabase
        .from("profiles")
        .select("id, full_name, email")
        .eq("company_id", profile.company_id)
        .order("full_name"),
    ]);

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title="Departments" />
      <div className="flex-1 p-6">
        <DepartmentsManager
          companyId={profile.company_id}
          departments={departments ?? []}
          branches={branches ?? []}
          people={people ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
