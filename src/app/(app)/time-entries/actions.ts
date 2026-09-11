"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { timeEntrySchema } from "@/lib/validations/time-entry";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function saveTimeEntry(
  entryId: string | null,
  input: unknown,
  submit: boolean,
): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = timeEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const fields = {
    task_id: data.task_id || null,
    entry_date: data.entry_date,
    hours: data.hours,
    description: data.description || null,
    status: submit ? ("submitted" as const) : ("draft" as const),
  };

  if (entryId) {
    const { data: existing } = await supabase
      .from("time_entries")
      .select("id, status")
      .eq("id", entryId)
      .eq("employee_id", profile.id)
      .maybeSingle();

    if (!existing) return { error: "Time entry not found." };
    if (existing.status !== "draft") {
      return { error: "Only a draft entry can be edited — withdraw it first." };
    }

    const { error } = await supabase.from("time_entries").update(fields).eq("id", entryId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("time_entries").insert({
      ...fields,
      company_id: profile.company_id,
      employee_id: profile.id,
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/time-entries");
  revalidatePath("/time-entries/review");
  revalidatePath("/");
  return { success: true };
}

export async function submitTimeEntry(entryId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("time_entries")
    .select("id, status")
    .eq("id", entryId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Time entry not found." };
  if (existing.status !== "draft") {
    return { error: "Only a draft entry can be submitted." };
  }

  const { error } = await supabase
    .from("time_entries")
    .update({ status: "submitted" })
    .eq("id", entryId);

  if (error) return { error: error.message };

  revalidatePath("/time-entries");
  revalidatePath("/time-entries/review");
  revalidatePath("/");
  return { success: true };
}

export async function withdrawTimeEntry(entryId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("time_entries")
    .select("id, status")
    .eq("id", entryId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Time entry not found." };
  // A rejected entry also gets to go back to draft, same as a submitted
  // one -- otherwise there's no way to fix and resubmit it short of
  // recreating the whole thing from scratch.
  if (existing.status !== "submitted" && existing.status !== "rejected") {
    return { error: "Only a submitted or rejected entry can be withdrawn." };
  }

  const { error } = await supabase
    .from("time_entries")
    .update({ status: "draft" })
    .eq("id", entryId);

  if (error) return { error: error.message };

  revalidatePath("/time-entries");
  revalidatePath("/time-entries/review");
  revalidatePath("/");
  return { success: true };
}

export async function deleteTimeEntry(entryId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("time_entries")
    .select("id, status")
    .eq("id", entryId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Time entry not found." };
  if (existing.status !== "draft") {
    return { error: "Only a draft entry can be deleted." };
  }

  const { error } = await supabase.from("time_entries").delete().eq("id", entryId);
  if (error) return { error: error.message };

  revalidatePath("/time-entries");
  revalidatePath("/");
  return { success: true };
}
