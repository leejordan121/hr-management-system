import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Company } from "@/lib/types/company";

import { CompaniesManager } from "./companies-manager";

export default async function SuperAdminCompaniesPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "super_admin") redirect("/");

  const supabase = await createClient();
  const { data: companies } = await supabase
    .from("companies")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<Company[]>();

  return (
    <>
      <SiteHeader title="Companies" />
      <div className="flex-1 p-6">
        <CompaniesManager companies={companies ?? []} />
      </div>
    </>
  );
}
