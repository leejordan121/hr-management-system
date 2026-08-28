import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Certification, EmployeeSkill, Skill } from "@/lib/types/skill";

import { SkillsCertificationsManager } from "./skills-certifications-manager";

export type EmployeeSkillRow = EmployeeSkill & {
  skills: { name: string; category: string } | null;
};

export default async function SkillsCertificationsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();

  const [{ data: employeeSkills }, { data: skills }, { data: certifications }] = await Promise.all([
    supabase
      .from("employee_skills")
      .select("*, skills(name, category)")
      .eq("employee_id", profile.id)
      .returns<EmployeeSkillRow[]>(),
    supabase
      .from("skills")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Skill[]>(),
    supabase
      .from("certifications")
      .select("*")
      .eq("employee_id", profile.id)
      .order("expiry_date", { ascending: true, nullsFirst: false })
      .returns<Certification[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/skills-certifications")} />
      <div className="flex-1 p-6">
        <SkillsCertificationsManager
          employeeSkills={employeeSkills ?? []}
          skills={skills ?? []}
          certifications={certifications ?? []}
        />
      </div>
    </>
  );
}
