import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import { PAYROLL_ELIGIBLE_STATUSES } from "@/lib/types/payroll";

import { DirectoryManager } from "./directory-manager";

export type DirectoryPerson = {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  job_title: string | null;
  employee_number: string | null;
  avatar_url: string | null;
  role: "super_admin" | "company_admin" | "hr" | "manager" | "employee";
  department_id: string | null;
  branch_id: string | null;
  manager_id: string | null;
  // Explicit FK name required: departments.department_head_id also points
  // back at profiles, so "departments(name)" alone is an ambiguous embed.
  departments: { name: string } | null;
  branches: { name: string } | null;
};

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { focus } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: people }, { data: departments }, { data: branches }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, email, phone, job_title, employee_number, avatar_url, role, department_id, branch_id, manager_id, departments!profiles_department_id_fkey(name), branches(name)",
      )
      .eq("company_id", profile.company_id)
      .in("employee_status", PAYROLL_ELIGIBLE_STATUSES)
      .order("full_name")
      .returns<DirectoryPerson[]>(),
    supabase.from("departments").select("*").eq("company_id", profile.company_id).order("name").returns<Department[]>(),
    supabase.from("branches").select("*").eq("company_id", profile.company_id).order("name").returns<Branch[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/directory")} />
      <div className="flex-1 p-6">
        <DirectoryManager
          people={people ?? []}
          departments={departments ?? []}
          branches={branches ?? []}
          initialFocusId={focus}
        />
      </div>
    </>
  );
}
