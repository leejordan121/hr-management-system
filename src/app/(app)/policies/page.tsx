import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { CompanyPolicy, PolicyAcknowledgment } from "@/lib/types/policy";

import { MyPoliciesManager } from "./my-policies-manager";

export default async function MyPoliciesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: policies }, { data: myAcknowledgments }] = await Promise.all([
    supabase
      .from("company_policies")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .returns<CompanyPolicy[]>(),
    supabase
      .from("policy_acknowledgments")
      .select("*")
      .eq("employee_id", profile.id)
      .returns<PolicyAcknowledgment[]>(),
  ]);

  const acknowledgmentsByPolicyId = new Map<string, PolicyAcknowledgment[]>();
  for (const ack of myAcknowledgments ?? []) {
    const list = acknowledgmentsByPolicyId.get(ack.policy_id) ?? [];
    list.push(ack);
    acknowledgmentsByPolicyId.set(ack.policy_id, list);
  }

  return (
    <>
      <SiteHeader title={t("/policies")} />
      <div className="flex-1 p-6">
        <MyPoliciesManager
          policies={policies ?? []}
          acknowledgmentsByPolicyId={Object.fromEntries(acknowledgmentsByPolicyId)}
        />
      </div>
    </>
  );
}
