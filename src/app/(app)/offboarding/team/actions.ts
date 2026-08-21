"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { OffboardingChecklist } from "@/lib/types/offboarding";
import {
  checklistSchema,
  initiateOffboardingSchema,
  offboardingDetailsSchema,
} from "@/lib/validations/offboarding";

export type ActionResult = { error: string } | { success: true };

async function requireManagerOrAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    return { ok: false as const, error: "You don't have permission to do that." };
  }
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return {
    ok: true as const,
    profile,
    isAdminOrHr: profile.role === "company_admin" || profile.role === "hr",
  };
}

async function requireAdminOrHr() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    return { ok: false as const, error: "You don't have permission to do that." };
  }
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function initiateOffboarding(input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };
  const { profile, isAdminOrHr } = check;

  const parsed = initiateOffboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const now = new Date().toISOString();
  const { error } = await supabase.from("offboardings").insert({
    company_id: profile.company_id,
    employee_id: data.employee_id,
    initiated_by: profile.id,
    exit_type: data.exit_type,
    // HR filing it directly needs no separate approval step; a manager's
    // case still has to pass through HR review first.
    status: isAdminOrHr ? "active" : "requested",
    reason: data.reason || null,
    notice_date: data.notice_date || null,
    last_working_day: data.last_working_day,
    ...(isAdminOrHr ? { decided_by: profile.id, decided_at: now } : {}),
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "This employee already has an open offboarding case." };
    }
    return { error: error.message };
  }

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  return { success: true };
}

export async function withdrawInitiatedOffboarding(caseId: string): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status, initiated_by")
    .eq("id", caseId)
    .eq("company_id", profile.company_id)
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

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  return { success: true };
}

export async function approveOffboarding(caseId: string): Promise<ActionResult> {
  const check = await requireAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status")
    .eq("id", caseId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!existing) return { error: "Offboarding case not found." };
  if (existing.status !== "requested") {
    return { error: "Only a requested case can be approved." };
  }

  const { error } = await supabase
    .from("offboardings")
    .update({ status: "active", decided_by: profile.id, decided_at: new Date().toISOString() })
    .eq("id", caseId);

  if (error) return { error: error.message };

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  return { success: true };
}

export async function rejectOffboarding(caseId: string): Promise<ActionResult> {
  const check = await requireAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status")
    .eq("id", caseId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!existing) return { error: "Offboarding case not found." };
  if (existing.status !== "requested") {
    return { error: "Only a requested case can be rejected." };
  }

  const { error } = await supabase
    .from("offboardings")
    .update({ status: "rejected", decided_by: profile.id, decided_at: new Date().toISOString() })
    .eq("id", caseId);

  if (error) return { error: error.message };

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  return { success: true };
}

export async function updateOffboardingDetails(
  caseId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = offboardingDetailsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status")
    .eq("id", caseId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!existing) return { error: "Offboarding case not found." };
  if (existing.status !== "active") {
    return { error: "Only an in-progress case can be edited." };
  }

  const { error } = await supabase
    .from("offboardings")
    .update({
      exit_type: data.exit_type,
      reason: data.reason || null,
      notice_date: data.notice_date || null,
      last_working_day: data.last_working_day,
    })
    .eq("id", caseId);

  if (error) return { error: error.message };

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  return { success: true };
}

export async function setChecklistItem(
  caseId: string,
  key: keyof OffboardingChecklist,
  value: boolean,
): Promise<ActionResult> {
  const check = await requireAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status, checklist")
    .eq("id", caseId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!existing) return { error: "Offboarding case not found." };
  if (existing.status !== "active") {
    return { error: "Only an in-progress case's checklist can be updated." };
  }

  const nextChecklist = checklistSchema.parse({
    ...(existing.checklist as OffboardingChecklist),
    [key]: value,
  });

  const { error } = await supabase
    .from("offboardings")
    .update({ checklist: nextChecklist })
    .eq("id", caseId);

  if (error) return { error: error.message };

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  return { success: true };
}

export async function completeOffboarding(caseId: string): Promise<ActionResult> {
  const check = await requireAdminOrHr();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("offboardings")
    .select("id, status, checklist")
    .eq("id", caseId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (!existing) return { error: "Offboarding case not found." };
  if (existing.status !== "active") {
    return { error: "Only an in-progress case can be completed." };
  }
  const checklist = existing.checklist as OffboardingChecklist;
  if (!Object.values(checklist).every(Boolean)) {
    return { error: "All exit checklist items must be completed first." };
  }

  const { error } = await supabase.rpc("complete_offboarding", {
    p_offboarding_id: caseId,
  });

  if (error) return { error: error.message };

  revalidatePath("/offboarding/team");
  revalidatePath("/offboarding");
  revalidatePath("/employees");
  revalidatePath("/");
  return { success: true };
}
