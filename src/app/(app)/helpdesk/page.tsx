import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { HelpdeskTicket } from "@/lib/types/helpdesk";

import { MyTicketsManager } from "./my-tickets-manager";

export default async function HelpdeskPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: tickets } = await supabase
    .from("helpdesk_tickets")
    .select("*")
    .eq("employee_id", profile.id)
    .order("updated_at", { ascending: false })
    .returns<HelpdeskTicket[]>();

  return (
    <>
      <SiteHeader title={t("/helpdesk")} />
      <div className="flex-1 p-6">
        <MyTicketsManager tickets={tickets ?? []} />
      </div>
    </>
  );
}
