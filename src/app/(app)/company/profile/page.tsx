import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Company } from "@/lib/types/company";

import { CompanyProfileForm } from "./company-profile-form";

export default async function CompanyProfilePage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  if (profile.role === "super_admin") {
    redirect("/super-admin/companies");
  }
  if (!profile.company_id) {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("id", profile.company_id)
    .single<Company>();

  if (!company) redirect("/");

  const readOnly = profile.role !== "company_admin";

  return (
    <>
      <SiteHeader title={t("/company/profile")} />
      <div className="flex-1 p-6">
        <div className="mx-auto max-w-3xl">
          {readOnly && (
            <p className="mb-6 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              Only a Company Admin can edit these settings. You&apos;re
              viewing this in read-only mode.
            </p>
          )}
          <CompanyProfileForm company={company} readOnly={readOnly} />
        </div>
      </div>
    </>
  );
}
