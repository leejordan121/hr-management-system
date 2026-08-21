"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { resignationSchema } from "@/lib/validations/offboarding";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function submitResignation(input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = resignationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("offboardings").insert({
    company_id: profile.company_id,
    employee_id: profile.id,
    initiated_by: profile.id,
    exit_type: "resignation",
    status: "requested",
    reason: data.reason || null,
    notice_date: data.notice_date || null,
    last_working_day: data.last_working_day,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "You already have an open offboarding case." };
    }
    return { error: error.message };
  }

  revalidatePath("/offboarding");
  revalidatePath("/offboarding/team");
  return { success: true };
}

export async function withdrawOwnOffboarding(caseId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status, initiated_by")
    .eq("id", caseId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Offboarding case not found." };
  if (existing.initiated_by !== profile.id) {
    return { error: "Only the person who submitted this can withdraw it." };
  }
  if (existing.status !== "requested") {
    return { error: "Only a request still awaiting HR review can be withdrawn." };
  }

  const { error } = await supabase
    .from("offboardings")
    .update({ status: "withdrawn" })
    .eq("id", caseId);

  if (error) return { error: error.message };

  revalidatePath("/offboarding");
  revalidatePath("/offboarding/team");
  return { success: true };
}
