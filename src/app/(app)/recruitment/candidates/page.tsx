import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Candidate } from "@/lib/types/recruitment";
import type { JobPosition } from "@/lib/types/recruitment";

import { CandidatesManager } from "./candidates-manager";

export default async function CandidatesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: candidates }, { data: positions }] = await Promise.all([
    supabase
      .from("candidates")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<Candidate[]>(),
    supabase
      .from("job_positions")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("title")
      .returns<JobPosition[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/recruitment/candidates")} />
      <div className="flex-1 p-6">
        <CandidatesManager candidates={candidates ?? []} positions={positions ?? []} />
      </div>
    </>
  );
}
