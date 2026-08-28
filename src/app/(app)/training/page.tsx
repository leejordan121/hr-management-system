import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeTraining, TrainingCourse } from "@/lib/types/training";

import { MyTrainingManager } from "./my-training-manager";

export default async function TrainingPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();

  const [{ data: courses }, { data: enrollments }] = await Promise.all([
    supabase
      .from("training_courses")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("is_active", true)
      .order("name")
      .returns<TrainingCourse[]>(),
    supabase
      .from("employee_training")
      .select("*")
      .eq("employee_id", profile.id)
      .returns<EmployeeTraining[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/training")} />
      <div className="flex-1 p-6">
        <MyTrainingManager courses={courses ?? []} enrollments={enrollments ?? []} />
      </div>
    </>
  );
}
