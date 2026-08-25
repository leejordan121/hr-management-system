import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";

import { RolesPermissionsManager } from "./roles-permissions-manager";

export default async function RolesPermissionsPage() {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  return (
    <>
      <SiteHeader title="Roles & Permissions" />
      <div className="flex-1 p-6">
        <RolesPermissionsManager />
      </div>
    </>
  );
}
