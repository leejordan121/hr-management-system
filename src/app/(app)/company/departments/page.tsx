import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import type { Shift } from "@/lib/types/shift";

import { DepartmentsManager } from "./departments-manager";

export default async function DepartmentsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: departments }, { data: branches }, { data: people }, { data: shifts }] =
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
      supabase
        .from("shifts")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Shift[]>(),
    ]);

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title={t("/company/departments")} />
      <div className="flex-1 p-6">
        <DepartmentsManager
          companyId={profile.company_id}
          departments={departments ?? []}
          branches={branches ?? []}
          people={people ?? []}
          shifts={shifts ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
