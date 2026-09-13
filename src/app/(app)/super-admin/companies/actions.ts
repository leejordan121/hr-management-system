"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { createCompanySchema } from "@/lib/validations/company";

export type ActionResult = { error: string } | { success: true };

export async function createCompany(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") {
    return { error: "Only a Super Admin can create companies." };
  }

  const parsed = createCompanySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("companies").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    created_by: profile.id,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "That slug is already taken." };
    }
    return { error: error.message };
  }

  revalidatePath("/super-admin/companies");
  return { success: true };
}

export async function setCompanyActive(
  companyId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") {
    return { error: "Only a Super Admin can do that." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ is_active: isActive })
    .eq("id", companyId);

  if (error) return { error: error.message };

  revalidatePath("/super-admin/companies");
  return { success: true };
}

// Temporary, until PayPal is wired up: this is the only way any company
// ever becomes paid-active. Every subscription table write is audit-logged
// (0067_module44_subscriptions.sql), so this isn't a silent override.
export async function setSubscriptionStatus(
  companyId: string,
  status: "trialing" | "active" | "paused",
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") {
    return { error: "Only a Super Admin can do that." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("company_subscriptions")
    .update({ status })
    .eq("company_id", companyId);

  if (error) return { error: error.message };

  revalidatePath(`/super-admin/companies/${companyId}`);
  return { success: true };
}

export async function extendTrial(companyId: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") {
    return { error: "Only a Super Admin can do that." };
  }

  // Adds 10 days to whatever the trial currently ends at (server-side, via
  // extend_trial_days -- see 0068_fix_extend_trial_semantics.sql) rather
  // than computing "10 days from now" client-side: the latter is only
  // genuinely +10 days if trial_ends_at happens to already be ~now, and
  // silently barely moves the date at all if clicked shortly after the
  // trial started.
  const supabase = await createClient();
  const { error } = await supabase.rpc("extend_trial_days", { p_company_id: companyId, p_days: 10 });

  if (error) return { error: error.message };

  revalidatePath(`/super-admin/companies/${companyId}`);
  return { success: true };
}
