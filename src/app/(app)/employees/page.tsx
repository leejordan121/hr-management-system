import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import type { Employee } from "@/lib/types/employee";

import { EmployeeDirectory } from "./employee-directory";

type EmployeeRow = Employee & {
  departments: { name: string } | null;
  branches: { name: string } | null;
};

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; department?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { status, department } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: employees }, { data: branches }, { data: departments }] =
    await Promise.all([
      // Explicit FK name required: departments.department_head_id also
      // points back at profiles, so "departments(name)" alone is an
      // ambiguous embed (PostgREST error PGRST201) once that column exists.
      supabase
        .from("profiles")
        .select(
          "*, departments!profiles_department_id_fkey(name), branches(name)",
        )
        .eq("company_id", profile.company_id)
        .order("full_name")
        .returns<EmployeeRow[]>(),
      supabase
        .from("branches")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Branch[]>(),
      supabase
        .from("departments")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Department[]>(),
    ]);

  return (
    <>
      <SiteHeader title={t("/employees")} />
      <div className="flex-1 p-6">
        <EmployeeDirectory
          // Force a fresh mount whenever the URL filters change — a plain
          // useState(prop) initializer only runs once, so without this key,
          // navigating from a filtered link (e.g. a dashboard card) back to
          // the bare directory would leave the old filters stuck in state.
          key={`${status ?? ""}:${department ?? ""}`}
          companyId={profile.company_id}
          employees={employees ?? []}
          branches={branches ?? []}
          departments={departments ?? []}
          initialStatusFilter={status}
          initialDepartmentFilter={department}
        />
      </div>
    </>
  );
}
