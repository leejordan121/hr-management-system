import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import { SecurityManager } from "./security-manager";

export type LoginHistoryRow = {
  id: string;
  success: boolean;
  failure_reason: string | null;
  ip_address: string | null;
  browser: string | null;
  os: string | null;
  device_type: string | null;
  created_at: string;
};

export default async function ProfileSecurityPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const [{ data: history }, { data: factors }] = await Promise.all([
    supabase
      .from("login_history")
      .select("id, success, failure_reason, ip_address, browser, os, device_type, created_at")
      .eq("actor_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<LoginHistoryRow[]>(),
    supabase.auth.mfa.listFactors(),
  ]);

  return (
    <>
      <SiteHeader title={t("/profile/security")} />
      <div className="flex-1 p-6">
        <SecurityManager
          history={history ?? []}
          initialEnrolled={(factors?.totp?.length ?? 0) > 0}
        />
      </div>
    </>
  );
}
