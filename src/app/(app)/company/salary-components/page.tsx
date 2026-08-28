import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { SalaryComponent } from "@/lib/types/payroll";

import { SalaryComponentsManager } from "./salary-components-manager";

export default async function SalaryComponentsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");

  const supabase = await createClient();
  const { data: components } = await supabase
    .from("salary_components")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("name")
    .returns<SalaryComponent[]>();

  return (
    <>
      <SiteHeader title={t("/company/salary-components")} />
      <div className="flex-1 p-6">
        <SalaryComponentsManager components={components ?? []} />
      </div>
    </>
  );
}
