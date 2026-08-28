import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";

import { RolesPermissionsManager } from "./roles-permissions-manager";

export default async function RolesPermissionsPage() {
  const t = await getTranslations("pageTitles");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  return (
    <>
      <SiteHeader title={t("/company/roles-permissions")} />
      <div className="flex-1 p-6">
        <RolesPermissionsManager />
      </div>
    </>
  );
}
