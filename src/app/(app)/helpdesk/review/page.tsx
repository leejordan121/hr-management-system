import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { HelpdeskTicket } from "@/lib/types/helpdesk";

import { TicketsReviewManager } from "./tickets-review-manager";

export type ReviewTicketRow = HelpdeskTicket & {
  employee: { full_name: string | null; email: string } | null;
  assignee: { full_name: string | null; email: string } | null;
};

export default async function HelpdeskReviewPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: tickets } = await supabase
    .from("helpdesk_tickets")
    .select(
      "*, employee:profiles!helpdesk_tickets_employee_id_fkey(full_name, email), assignee:profiles!helpdesk_tickets_assigned_to_fkey(full_name, email)",
    )
    .eq("company_id", profile.company_id)
    .order("status", { ascending: true })
    .order("updated_at", { ascending: false })
    .returns<ReviewTicketRow[]>();

  return (
    <>
      <SiteHeader title={t("/helpdesk/review")} />
      <div className="flex-1 p-6">
        <TicketsReviewManager tickets={tickets ?? []} />
      </div>
    </>
  );
}
