import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeDocument } from "@/lib/types/document";

import { MyDocumentsManager } from "./my-documents-manager";

export default async function MyDocumentsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: documents } = await supabase
    .from("employee_documents")
    .select("*")
    .eq("employee_id", profile.id)
    .eq("visibility", "employee_visible")
    .order("created_at", { ascending: false })
    .returns<EmployeeDocument[]>();

  return (
    <>
      <SiteHeader title="My Documents" />
      <div className="flex-1 p-6">
        <MyDocumentsManager documents={documents ?? []} />
      </div>
    </>
  );
}
