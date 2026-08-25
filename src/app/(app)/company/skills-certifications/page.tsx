import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { Certification, Skill } from "@/lib/types/skill";

import { CompanySkillsCertificationsManager } from "./company-skills-certifications-manager";

export type CertificationRow = Certification & {
  employee: { full_name: string | null; email: string } | null;
};

export default async function CompanySkillsCertificationsPage() {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();

  const [{ data: skills }, { data: certifications }] = await Promise.all([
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
  ]);

  return (
    <>
      <SiteHeader title="Skills & Certifications" />
      <div className="flex-1 p-6">
        <CompanySkillsCertificationsManager skills={skills ?? []} certifications={certifications ?? []} />
      </div>
    </>
  );
}
