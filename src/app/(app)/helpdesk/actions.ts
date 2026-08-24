"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { createTicketSchema, messageSchema, ticketStatusSchema } from "@/lib/validations/helpdesk";

export type ActionResult = { error: string } | { success: true };
export type CreateTicketResult = { error: string } | { success: true; ticketId: string };

export async function createTicket(input: unknown): Promise<CreateTicketResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };
  if (!profile.company_id) return { error: "No company assigned." };

  const parsed = createTicketSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: ticket, error: ticketError } = await supabase
    .from("helpdesk_tickets")
    .insert({
      company_id: profile.company_id,
      employee_id: profile.id,
      category: data.category,
      title: data.title,
    })
    .select("id")
    .single();
  if (ticketError) return { error: ticketError.message };

  const { error: messageError } = await supabase.from("helpdesk_ticket_messages").insert({
    ticket_id: ticket.id,
    sender_id: profile.id,
    body: data.message,
  });
  if (messageError) {
    await supabase.from("helpdesk_tickets").delete().eq("id", ticket.id);
    return { error: messageError.message };
  }

  revalidatePath("/helpdesk");
  revalidatePath("/helpdesk/review");
  return { success: true, ticketId: ticket.id };
}

export async function addMessage(ticketId: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("helpdesk_ticket_messages").insert({
    ticket_id: ticketId,
    sender_id: profile.id,
    body: parsed.data.body,
  });
  if (error) return { error: error.message };

  revalidatePath(`/helpdesk/${ticketId}`);
  revalidatePath("/helpdesk");
  revalidatePath("/helpdesk/review");
  return { success: true };
}

export async function updateTicketStatus(ticketId: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const parsed = ticketStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("helpdesk_tickets")
    .update({ status: parsed.data.status })
    .eq("id", ticketId);
  if (error) return { error: error.message };

  revalidatePath(`/helpdesk/${ticketId}`);
  revalidatePath("/helpdesk");
  revalidatePath("/helpdesk/review");
  return { success: true };
}

export async function assignTicket(ticketId: string, assigneeId: string | null): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("helpdesk_tickets")
    .update({ assigned_to: assigneeId })
    .eq("id", ticketId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath(`/helpdesk/${ticketId}`);
  revalidatePath("/helpdesk/review");
  return { success: true };
}
