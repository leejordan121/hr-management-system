import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { Certification, EmployeeSkill, Skill } from "@/lib/types/skill";

import { CompanySkillsCertificationsManager } from "./company-skills-certifications-manager";

export type CertificationRow = Certification & {
  employee: { full_name: string | null; email: string } | null;
};

export type EmployeeSkillDirectoryRow = EmployeeSkill & {
  employee: { full_name: string | null; email: string } | null;
  skills: { name: string; category: string } | null;
};

export default async function CompanySkillsCertificationsPage() {
  const t = await getTranslations("pageTitles");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();

  const [{ data: skills }, { data: certifications }, { data: employeeSkills }] = await Promise.all([
    supabase
      .from("skills")
      .select("*")
      .eq("company_id", check.companyId)
      .order("name")
      .returns<Skill[]>(),
    supabase
      .from("certifications")
      .select("*, employee:profiles!certifications_employee_id_fkey(full_name, email)")
      .eq("company_id", check.companyId)
      .order("expiry_date", { ascending: true, nullsFirst: false })
      .returns<CertificationRow[]>(),
    // Company-wide skill roster -- lets HR answer "who has React at
    // Advanced?" for promotions/recruitment/project-staffing decisions,
    // the exact use cases the module spec calls out. RLS (admin_hr_view_
    // employee_skills, 0050) already scopes this to the caller's own
    // company via a join through profiles, so no explicit filter is
    // needed here -- same pattern as the Training Records query (0052).
    supabase
      .from("employee_skills")
      .select("*, employee:profiles!employee_skills_employee_id_fkey(full_name, email), skills(name, category)")
      .returns<EmployeeSkillDirectoryRow[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/company/skills-certifications")} />
      <div className="flex-1 p-6">
        <CompanySkillsCertificationsManager
          skills={skills ?? []}
          certifications={certifications ?? []}
          employeeSkills={employeeSkills ?? []}
        />
      </div>
    </>
  );
}
