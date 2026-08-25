"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { enrollBenefitSchema } from "@/lib/validations/benefit";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function enrollInBenefit(planId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = enrollBenefitSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("benefit_enrollments").insert({
    plan_id: planId,
    employee_id: check.profile.id,
    coverage_level: parsed.data.coverage_level,
  });
  if (error) {
    if (error.code === "23505") return { error: "You're already enrolled in this plan." };
    return { error: error.message };
  }

  revalidatePath("/benefits");
  return { success: true };
}

export async function updateOwnEnrollmentCoverage(enrollmentId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = enrollBenefitSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_enrollments")
    .update({ coverage_level: parsed.data.coverage_level })
    .eq("id", enrollmentId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  return { success: true };
}

export async function waiveOwnEnrollment(enrollmentId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_enrollments")
    .update({ status: "waived" })
    .eq("id", enrollmentId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  return { success: true };
}

export async function resumeOwnEnrollment(enrollmentId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_enrollments")
    .update({ status: "enrolled" })
    .eq("id", enrollmentId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  return { success: true };
}

export async function terminateOwnEnrollment(enrollmentId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("benefit_enrollments")
    .update({ status: "terminated" })
    .eq("id", enrollmentId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  return { success: true };
}
