"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { timeEntryReviewSchema } from "@/lib/validations/time-entry";

export type ActionResult = { error: string } | { success: true };

export async function reviewTimeEntry(entryId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = timeEntryReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: entry } = await supabase
    .from("time_entries")
    .select("id, status")
    .eq("id", entryId)
    .eq("company_id", check.companyId)
    .maybeSingle();

  if (!entry) return { error: "Time entry not found." };
  if (entry.status !== "submitted") {
    return { error: "This time entry has already been reviewed." };
  }

  const profile = await getCurrentProfile();
  const { error } = await supabase
    .from("time_entries")
    .update({
      status: data.status,
      reviewed_by: profile?.id ?? null,
      reviewed_at: new Date().toISOString(),
      review_notes: data.review_notes || null,
    })
    .eq("id", entryId);

  if (error) return { error: error.message };

  revalidatePath("/time-entries/review");
  revalidatePath("/time-entries");
  revalidatePath("/");
  return { success: true };
}
