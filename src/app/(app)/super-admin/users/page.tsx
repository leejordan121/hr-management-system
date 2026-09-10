import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import { UsersManager, type PlatformUser } from "./users-manager";

export default async function SuperAdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { q } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "super_admin") redirect("/");

  const supabase = await createClient();
  const { data: users } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, role, is_active, created_at, company:companies(id, name)",
    )
    .order("created_at", { ascending: false })
    .returns<PlatformUser[]>();

  return (
    <>
      <SiteHeader title={t("/super-admin/users")} />
      <div className="flex-1 p-6">
        <UsersManager users={users ?? []} initialQuery={q} />
      </div>
    </>
  );
}
