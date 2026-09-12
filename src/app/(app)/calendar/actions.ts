"use server";

import { refresh, revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { companyEventSchema } from "@/lib/validations/company-event";

export type ActionResult = { error: string } | { success: true };

export async function createCompanyEvent(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = companyEventSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { error } = await supabase.from("company_events").insert({
    company_id: check.companyId,
    branch_id: data.branch_id || null,
    department_id: data.department_id || null,
    title: data.title,
    description: data.description || null,
    event_date: data.event_date,
    created_by: profile?.id ?? null,
  });

  if (error) return { error: error.message };

  revalidatePath("/calendar");
  refresh();
  return { success: true };
}

export async function updateCompanyEvent(eventId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = companyEventSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("company_events")
    .update({
      branch_id: data.branch_id || null,
      department_id: data.department_id || null,
      title: data.title,
      description: data.description || null,
      event_date: data.event_date,
    })
    .eq("id", eventId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Event not found." };

  revalidatePath("/calendar");
  refresh();
  return { success: true };
}

export async function deleteCompanyEvent(eventId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("company_events")
    .delete()
    .eq("id", eventId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) return { error: error.message };
  if (!deleted || deleted.length === 0) return { error: "Event not found." };

  revalidatePath("/calendar");
  refresh();
  return { success: true };
}
