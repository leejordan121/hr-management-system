import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import type { CompanyProperty } from "@/lib/types/company-property";

import { CompanyPropertyManager } from "./company-property-manager";

export type CompanyPropertyRow = CompanyProperty & {
  branches: { name: string } | null;
  departments: { name: string } | null;
};

export default async function CompanyPropertyPage() {
  const t = await getTranslations("pageTitles");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();

  const [{ data: property }, { data: branches }, { data: departments }] = await Promise.all([
    supabase
      .from("company_property")
      .select("*, branches(name), departments(name)")
      .eq("company_id", check.companyId)
      .order("created_at", { ascending: false })
      .returns<CompanyPropertyRow[]>(),
    supabase
      .from("branches")
      .select("*")
      .eq("company_id", check.companyId)
      .order("name")
      .returns<Branch[]>(),
    supabase
      .from("departments")
      .select("*")
      .eq("company_id", check.companyId)
      .order("name")
      .returns<Department[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/company/property")} />
      <div className="flex-1 p-6">
        <CompanyPropertyManager
          property={property ?? []}
          branches={branches ?? []}
          departments={departments ?? []}
        />
      </div>
    </>
  );
}
