"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { benefitClaimSchema, enrollBenefitSchema } from "@/lib/validations/benefit";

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

export async function saveBenefitClaim(
  claimId: string | null,
  input: unknown,
  submit: boolean,
): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = benefitClaimSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const fields = {
    enrollment_id: data.enrollment_id,
    amount: data.amount,
    claim_date: data.claim_date,
    description: data.description || null,
    status: submit ? ("submitted" as const) : ("draft" as const),
  };

  if (claimId) {
    const { data: existing } = await supabase
      .from("benefit_claims")
      .select("id, status")
      .eq("id", claimId)
      .eq("employee_id", profile.id)
      .maybeSingle();

    if (!existing) return { error: "Claim not found." };
    if (existing.status !== "draft") {
      return { error: "Only a draft claim can be edited — withdraw it first." };
    }

    const { error } = await supabase.from("benefit_claims").update(fields).eq("id", claimId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("benefit_claims").insert({
      ...fields,
      company_id: profile.company_id,
      employee_id: profile.id,
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/benefits");
  revalidatePath("/benefits/review");
  revalidatePath("/approvals");
  return { success: true };
}

export async function submitBenefitClaim(claimId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("benefit_claims")
    .select("id, status")
    .eq("id", claimId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Claim not found." };
  if (existing.status !== "draft") return { error: "Only a draft claim can be submitted." };

  const { error } = await supabase
    .from("benefit_claims")
    .update({ status: "submitted" })
    .eq("id", claimId);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  revalidatePath("/benefits/review");
  revalidatePath("/approvals");
  return { success: true };
}

export async function withdrawBenefitClaim(claimId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("benefit_claims")
    .select("id, status")
    .eq("id", claimId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Claim not found." };
  // A rejected claim also gets to go back to draft, same as a submitted
  // one -- otherwise there's no way to fix and resubmit it short of
  // recreating the whole thing from scratch.
  if (existing.status !== "submitted" && existing.status !== "rejected") {
    return { error: "Only a submitted or rejected claim can be withdrawn." };
  }

  const { error } = await supabase
    .from("benefit_claims")
    .update({ status: "draft" })
    .eq("id", claimId);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  revalidatePath("/benefits/review");
  revalidatePath("/approvals");
  return { success: true };
}

export async function deleteBenefitClaim(claimId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("benefit_claims")
    .select("id, status")
    .eq("id", claimId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Claim not found." };
  if (existing.status !== "draft") return { error: "Only a draft claim can be deleted." };

  const { error } = await supabase.from("benefit_claims").delete().eq("id", claimId);
  if (error) return { error: error.message };

  revalidatePath("/benefits");
  return { success: true };
}
