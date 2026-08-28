import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { CompanyDocument } from "@/lib/types/company-document";

import { MyDocumentLibraryManager } from "./my-document-library-manager";

export default async function DocumentLibraryPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: documents } = await supabase
    .from("company_documents")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("name")
    .returns<CompanyDocument[]>();

  return (
    <>
      <SiteHeader title={t("/document-library")} />
      <div className="flex-1 p-6">
        <MyDocumentLibraryManager documents={documents ?? []} />
      </div>
    </>
  );
}
