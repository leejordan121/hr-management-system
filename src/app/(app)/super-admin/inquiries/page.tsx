import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { ContactInquiry } from "@/lib/types/contact";

import { InquiriesManager } from "./inquiries-manager";

export default async function SuperAdminInquiriesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "super_admin") redirect("/");

  const supabase = await createClient();
  const { data: inquiries } = await supabase
    .from("contact_inquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<ContactInquiry[]>();

  return (
    <>
      <SiteHeader title={t("/super-admin/inquiries")} />
      <div className="flex-1 p-6">
        <InquiriesManager inquiries={inquiries ?? []} />
      </div>
    </>
  );
}
