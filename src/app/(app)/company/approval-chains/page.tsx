import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalChain, ApprovalChainStep } from "@/lib/types/approval";

import { ApprovalChainsManager } from "./approval-chains-manager";

export type ChainWithSteps = ApprovalChain & { steps: ApprovalChainStep[] };

export default async function ApprovalChainsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: chains }, { data: steps }] = await Promise.all([
    supabase
      .from("approval_chains")
      .select("*")
      .eq("company_id", profile.company_id)
      .returns<ApprovalChain[]>(),
    supabase
      .from("approval_chain_steps")
      .select("*, approval_chains!inner(company_id)")
      .eq("approval_chains.company_id", profile.company_id)
      .order("step_order")
      .returns<(ApprovalChainStep & { approval_chains: { company_id: string } })[]>(),
  ]);

  const chainsWithSteps: ChainWithSteps[] = (chains ?? []).map((chain) => ({
    ...chain,
    steps: (steps ?? []).filter((s) => s.chain_id === chain.id),
  }));

  return (
    <>
      <SiteHeader title={t("/company/approval-chains")} />
      <div className="flex-1 p-6">
        <ApprovalChainsManager chains={chainsWithSteps} />
      </div>
    </>
  );
}
