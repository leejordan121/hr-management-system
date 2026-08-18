import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import { UsersManager, type PlatformUser } from "./users-manager";

export default async function SuperAdminUsersPage() {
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
      <SiteHeader title="Users" />
      <div className="flex-1 p-6">
        <UsersManager users={users ?? []} />
      </div>
    </>
  );
}
