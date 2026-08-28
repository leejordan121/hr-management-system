import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { PAYROLL_ELIGIBLE_STATUSES } from "@/lib/types/payroll";
import type { CompanyPolicy, PolicyAcknowledgment } from "@/lib/types/policy";

import { PoliciesManager } from "./policies-manager";

export type PolicyEmployee = { id: string; full_name: string | null; email: string };

export default async function CompanyPoliciesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: policies }, { data: employees }] = await Promise.all([
    supabase
      .from("company_policies")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<CompanyPolicy[]>(),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("company_id", profile.company_id)
      .in("employee_status", PAYROLL_ELIGIBLE_STATUSES)
      .order("full_name")
      .returns<PolicyEmployee[]>(),
  ]);

  const policyIds = (policies ?? []).map((p) => p.id);
  const { data: acknowledgments } =
    policyIds.length > 0
      ? await supabase
          .from("policy_acknowledgments")
          .select("*")
          .in("policy_id", policyIds)
          .returns<PolicyAcknowledgment[]>()
      : { data: [] as PolicyAcknowledgment[] };

  const acknowledgmentsByPolicyId = new Map<string, PolicyAcknowledgment[]>();
  for (const ack of acknowledgments ?? []) {
    const list = acknowledgmentsByPolicyId.get(ack.policy_id) ?? [];
    list.push(ack);
    acknowledgmentsByPolicyId.set(ack.policy_id, list);
  }

  return (
    <>
      <SiteHeader title={t("/company/policies")} />
      <div className="flex-1 p-6">
        <PoliciesManager
          policies={policies ?? []}
          employees={employees ?? []}
          acknowledgmentsByPolicyId={Object.fromEntries(acknowledgmentsByPolicyId)}
        />
      </div>
    </>
  );
}
