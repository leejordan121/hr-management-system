import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Department } from "@/lib/types/company";
import type { JobPosition } from "@/lib/types/recruitment";

import { PositionsManager } from "./positions-manager";

export type ManagerOption = { id: string; full_name: string | null; email: string };

export default async function JobPositionsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: positions }, { data: departments }, { data: managers }] = await Promise.all([
    supabase
      .from("job_positions")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<JobPosition[]>(),
    supabase
      .from("departments")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Department[]>(),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("company_id", profile.company_id)
      .in("role", ["manager", "company_admin", "hr"])
      .order("full_name")
      .returns<ManagerOption[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/recruitment/positions")} />
      <div className="flex-1 p-6">
        <PositionsManager
          positions={positions ?? []}
          departments={departments ?? []}
          managers={managers ?? []}
        />
      </div>
    </>
  );
}
