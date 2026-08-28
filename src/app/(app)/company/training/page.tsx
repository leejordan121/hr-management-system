import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeTraining, TrainingCourse } from "@/lib/types/training";

import { CompanyTrainingManager } from "./company-training-manager";

export type TrainingRecordRow = EmployeeTraining & {
  employee: { full_name: string | null; email: string } | null;
  training_courses: { name: string } | null;
};

export type SelectableEmployee = { id: string; full_name: string | null; email: string };

export default async function CompanyTrainingPage() {
  const t = await getTranslations("pageTitles");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();

  const [{ data: courses }, { data: records }, { data: employees }] = await Promise.all([
    supabase
      .from("training_courses")
      .select("*")
      .eq("company_id", check.companyId)
      .order("created_at", { ascending: false })
      .returns<TrainingCourse[]>(),
    supabase
      .from("employee_training")
      .select("*, employee:profiles!employee_training_employee_id_fkey(full_name, email), training_courses(name)")
      .order("created_at", { ascending: false })
      .returns<TrainingRecordRow[]>(),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("company_id", check.companyId)
      .order("full_name")
      .returns<SelectableEmployee[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/company/training")} />
      <div className="flex-1 p-6">
        <CompanyTrainingManager
          courses={courses ?? []}
          records={records ?? []}
          employees={employees ?? []}
        />
      </div>
    </>
  );
}
