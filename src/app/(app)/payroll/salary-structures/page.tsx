import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { pickCurrentStructurePerEmployee } from "@/lib/payroll/run-payroll";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import {
  PAYROLL_ELIGIBLE_STATUSES,
  type SalaryComponent,
  type SalaryStructure,
  type SalaryStructureItem,
} from "@/lib/types/payroll";

import { SalaryStructuresManager } from "./salary-structures-manager";

export type PayrollEmployee = {
  id: string;
  full_name: string | null;
  email: string;
  employee_number: string | null;
  employee_status: string;
  joining_date: string | null;
};

export default async function SalaryStructuresPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: employees }, { data: components }, { data: structures }, { data: company }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, employee_number, employee_status, joining_date")
        .eq("company_id", profile.company_id)
        .in("employee_status", PAYROLL_ELIGIBLE_STATUSES)
        .order("full_name")
        .returns<PayrollEmployee[]>(),
      // Fetches every component, active or not -- an employee's existing
      // salary structure can reference a component that's since been
      // deactivated, and the edit dialog needs to still show that row
      // (SalaryStructureFormDialog filters back down to "active, or
      // already assigned to this employee" itself) rather than having it
      // silently vanish from the editor while still quietly applying in
      // payroll.
      supabase
        .from("salary_components")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<SalaryComponent[]>(),
      supabase
        .from("salary_structures")
        .select("*")
        .eq("company_id", profile.company_id)
        .returns<SalaryStructure[]>(),
      supabase.from("companies").select("currency").eq("id", profile.company_id).maybeSingle(),
    ]);

  const today = new Date().toISOString().slice(0, 10);
  const currentStructureByEmployee = pickCurrentStructurePerEmployee(structures ?? [], today);

  const currentStructureIds = Array.from(currentStructureByEmployee.values()).map((s) => s.id);
  const { data: items } =
    currentStructureIds.length > 0
      ? await supabase
          .from("salary_structure_items")
          .select("*")
          .in("salary_structure_id", currentStructureIds)
          .returns<SalaryStructureItem[]>()
      : { data: [] as SalaryStructureItem[] };

  const itemsByStructureId = new Map<string, SalaryStructureItem[]>();
  for (const item of items ?? []) {
    const list = itemsByStructureId.get(item.salary_structure_id) ?? [];
    list.push(item);
    itemsByStructureId.set(item.salary_structure_id, list);
  }

  return (
    <>
      <SiteHeader title={t("/payroll/salary-structures")} />
      <div className="flex-1 p-6">
        <SalaryStructuresManager
          employees={employees ?? []}
          components={components ?? []}
          currentStructureByEmployee={Object.fromEntries(currentStructureByEmployee)}
          itemsByStructureId={Object.fromEntries(itemsByStructureId)}
          currency={company?.currency ?? "USD"}
        />
      </div>
    </>
  );
}
