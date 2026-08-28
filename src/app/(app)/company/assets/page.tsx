import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { AssetAssignment, CompanyAsset } from "@/lib/types/asset";

import { AssetsManager } from "./assets-manager";

export type AssetEmployee = { id: string; full_name: string | null; email: string };

export default async function CompanyAssetsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: assets }, { data: employees }, { data: company }] = await Promise.all([
    supabase
      .from("company_assets")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<CompanyAsset[]>(),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("company_id", profile.company_id)
      .order("full_name")
      .returns<AssetEmployee[]>(),
    supabase.from("companies").select("currency").eq("id", profile.company_id).maybeSingle(),
  ]);

  const assetIds = (assets ?? []).map((a) => a.id);
  const { data: assignments } =
    assetIds.length > 0
      ? await supabase
          .from("asset_assignments")
          .select("*")
          .in("asset_id", assetIds)
          .order("assigned_date", { ascending: false })
          .returns<AssetAssignment[]>()
      : { data: [] as AssetAssignment[] };

  const assignmentsByAssetId = new Map<string, AssetAssignment[]>();
  for (const assignment of assignments ?? []) {
    const list = assignmentsByAssetId.get(assignment.asset_id) ?? [];
    list.push(assignment);
    assignmentsByAssetId.set(assignment.asset_id, list);
  }

  return (
    <>
      <SiteHeader title={t("/company/assets")} />
      <div className="flex-1 p-6">
        <AssetsManager
          assets={assets ?? []}
          employees={employees ?? []}
          assignmentsByAssetId={Object.fromEntries(assignmentsByAssetId)}
          currency={company?.currency ?? "USD"}
        />
      </div>
    </>
  );
}
