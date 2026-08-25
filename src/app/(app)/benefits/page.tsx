import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { BenefitEnrollment, BenefitPlan } from "@/lib/types/benefit";

import { MyBenefitsManager } from "./my-benefits-manager";

export default async function BenefitsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();

  const [{ data: plans }, { data: enrollments }] = await Promise.all([
    supabase
      .from("benefit_plans")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("status", "active")
      .order("name")
      .returns<BenefitPlan[]>(),
    supabase
      .from("benefit_enrollments")
      .select("*")
      .eq("employee_id", profile.id)
      .neq("status", "terminated")
      .returns<BenefitEnrollment[]>(),
  ]);

  return (
    <>
      <SiteHeader title="My Benefits" />
      <div className="flex-1 p-6">
        <MyBenefitsManager plans={plans ?? []} enrollments={enrollments ?? []} />
      </div>
    </>
  );
}
