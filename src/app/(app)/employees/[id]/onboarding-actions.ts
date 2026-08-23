"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { OnboardingChecklist } from "@/lib/types/onboarding";

export type ActionResult = { error: string } | { success: true };

export async function setOnboardingChecklistItem(
  onboardingId: string,
  key: keyof OnboardingChecklist,
  value: boolean,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("onboardings")
    .select("id, status, checklist, employee_id")
    .eq("id", onboardingId)
    .eq("company_id", check.companyId)
    .maybeSingle();

  if (!existing) return { error: "Onboarding case not found." };
  if (existing.status !== "in_progress") {
    return { error: "Only an in-progress case's checklist can be updated." };
  }

  const nextChecklist = { ...(existing.checklist as OnboardingChecklist), [key]: value };

  const { error } = await supabase
    .from("onboardings")
    .update({ checklist: nextChecklist })
    .eq("id", onboardingId);

  if (error) return { error: error.message };

  revalidatePath(`/employees/${existing.employee_id}`);
  revalidatePath("/onboarding");
  return { success: true };
}

export async function completeOnboarding(onboardingId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("onboardings")
    .select("employee_id")
    .eq("id", onboardingId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Onboarding case not found." };

  const actingProfile = await getCurrentProfile();
  const { error } = await supabase
    .from("onboardings")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      completed_by: actingProfile?.id ?? null,
    })
    .eq("id", onboardingId);

  if (error) return { error: error.message };

  revalidatePath(`/employees/${existing.employee_id}`);
  revalidatePath("/onboarding");
  return { success: true };
}
