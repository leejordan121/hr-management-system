import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeDocument } from "@/lib/types/document";

import { CompanyDocumentsManager } from "./company-documents-manager";

type DocumentRow = EmployeeDocument & {
  profiles: { full_name: string | null; email: string } | null;
};

export default async function CompanyDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ expiring?: string; type?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { expiring, type } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  // Explicit FK name required: employee_documents.uploaded_by also points
  // back at profiles, so "profiles(...)" alone is an ambiguous embed.
  const { data: documents } = await supabase
    .from("employee_documents")
    .select(
      "*, profiles!employee_documents_employee_id_fkey(full_name, email)",
    )
    .eq("company_id", profile.company_id)
    .order("expiry_date", { ascending: true, nullsFirst: false })
    .returns<DocumentRow[]>();

  return (
    <>
      <SiteHeader title={t("/company/documents")} />
      <div className="flex-1 p-6">
        <CompanyDocumentsManager
          key={`${expiring ?? ""}:${type ?? ""}`}
          documents={documents ?? []}
          initialExpiringOnly={expiring === "1"}
          initialTypeFilter={type}
        />
      </div>
    </>
  );
}
