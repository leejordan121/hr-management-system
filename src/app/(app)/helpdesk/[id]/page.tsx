import { notFound, redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { HelpdeskTicket, TicketMessage } from "@/lib/types/helpdesk";

import { TicketThread } from "./ticket-thread";

export type TicketDetail = HelpdeskTicket & {
  employee: { full_name: string | null; email: string } | null;
  assignee: { full_name: string | null; email: string } | null;
};

export type MessageRow = TicketMessage & {
  sender: { full_name: string | null; email: string } | null;
};

export type AdminHrOption = { id: string; full_name: string | null; email: string };

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";

  const [{ data: ticket }, { data: messages }, { data: admins }] = await Promise.all([
    supabase
      .from("helpdesk_tickets")
      .select(
        "*, employee:profiles!helpdesk_tickets_employee_id_fkey(full_name, email), assignee:profiles!helpdesk_tickets_assigned_to_fkey(full_name, email)",
      )
      .eq("id", id)
      .maybeSingle<TicketDetail>(),
    supabase
      .from("helpdesk_ticket_messages")
      .select("*, sender:profiles!helpdesk_ticket_messages_sender_id_fkey(full_name, email)")
      .eq("ticket_id", id)
      .order("created_at", { ascending: true })
      .returns<MessageRow[]>(),
    isAdminOrHr
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("company_id", profile.company_id)
          .in("role", ["company_admin", "hr"])
          .order("full_name")
          .returns<AdminHrOption[]>()
      : Promise.resolve({ data: [] as AdminHrOption[] }),
  ]);

  if (!ticket) notFound();

  return (
    <>
      <SiteHeader title={ticket.title} />
      <div className="flex-1 p-6">
        <div className="mx-auto max-w-2xl">
          <TicketThread
            ticket={ticket}
            messages={messages ?? []}
            currentUserId={profile.id}
            isAdminOrHr={isAdminOrHr}
            adminHrOptions={admins ?? []}
          />
        </div>
      </div>
    </>
  );
}
