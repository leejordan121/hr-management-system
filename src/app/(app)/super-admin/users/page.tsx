import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import { UsersManager, type PlatformUser } from "./users-manager";

export default async function SuperAdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { q, role } = await searchParams;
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

  const validRoles = ["super_admin", "company_admin", "hr", "manager", "employee"];
  const initialRole = validRoles.includes(role ?? "") ? (role as PlatformUser["role"]) : undefined;

  return (
    <>
      <SiteHeader title={t("/super-admin/users")} />
      <div className="flex-1 p-6">
        <UsersManager users={users ?? []} initialQuery={q} initialRole={initialRole} />
      </div>
    </>
  );
}
