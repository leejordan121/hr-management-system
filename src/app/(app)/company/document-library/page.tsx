import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import type { CompanyDocument } from "@/lib/types/company-document";

import { CompanyDocumentLibraryManager } from "./company-document-library-manager";

export default async function CompanyDocumentLibraryPage() {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const supabase = await createClient();
  const { data: documents } = await supabase
    .from("company_documents")
    .select("*")
    .eq("company_id", check.companyId)
    .order("expiry_date", { ascending: true, nullsFirst: false })
    .returns<CompanyDocument[]>();

  return (
    <>
      <SiteHeader title="Document Library" />
      <div className="flex-1 p-6">
        <CompanyDocumentLibraryManager documents={documents ?? []} />
      </div>
    </>
  );
}
