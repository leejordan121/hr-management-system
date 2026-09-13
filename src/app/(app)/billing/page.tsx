import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getGateState } from "@/lib/subscription/get-gate-state";
import { getCurrentProfile } from "@/lib/supabase/get-profile";

import { BillingManager } from "./billing-manager";

export default async function BillingPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();

  // Deliberately NOT requireCompanyAdminOrHr() -- that helper also rejects
  // when the subscription is blocked, and this is exactly the page a
  // blocked company_admin/hr is redirected to. Role-gate only; the whole
  // point of this page is to stay reachable regardless of billing state.
  if (!profile || (profile.role !== "company_admin" && profile.role !== "hr")) {
    redirect("/");
  }

  const gate = await getGateState();

  return (
    <>
      <SiteHeader title={t("/billing")} />
      <div className="flex-1 p-6">
        <BillingManager gate={gate} />
      </div>
    </>
  );
}
