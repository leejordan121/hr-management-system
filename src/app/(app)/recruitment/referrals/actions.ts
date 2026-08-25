"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { referralReviewSchema } from "@/lib/validations/referral";

export type ActionResult = { error: string } | { success: true };

export async function convertReferralToCandidate(referralId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = referralReviewSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { data: referral } = await supabase
    .from("employee_referrals")
    .select("id, status, job_position_id, candidate_name, candidate_email, candidate_phone, resume_path")
    .eq("id", referralId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!referral) return { error: "Referral not found." };
  if (referral.status !== "submitted") return { error: "Only a submitted referral can be converted." };

  const { data: candidate, error: candidateError } = await supabase
    .from("candidates")
    .insert({
      company_id: check.companyId,
      job_position_id: referral.job_position_id,
      name: referral.candidate_name,
      email: referral.candidate_email,
      phone: referral.candidate_phone,
      resume_path: referral.resume_path,
      source: "Employee Referral",
    })
    .select("id")
    .single();
  if (candidateError) return { error: candidateError.message };

  const actingProfile = await getCurrentProfile();
  const { error: updateError } = await supabase
    .from("employee_referrals")
    .update({
      status: "converted",
      candidate_id: candidate.id,
      reviewed_by: actingProfile?.id ?? null,
      reviewed_at: new Date().toISOString(),
      review_notes: parsed.data.review_notes || null,
    })
    .eq("id", referralId);
  if (updateError) {
    // Don't leave an orphaned candidate if we couldn't link it back.
    await supabase.from("candidates").delete().eq("id", candidate.id);
    return { error: updateError.message };
  }

  revalidatePath("/recruitment/referrals");
  revalidatePath("/recruitment/candidates");
  revalidatePath("/referrals");
  return { success: true };
}

export async function declineReferral(referralId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = referralReviewSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { data: referral } = await supabase
    .from("employee_referrals")
    .select("id, status")
    .eq("id", referralId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!referral) return { error: "Referral not found." };
  if (referral.status !== "submitted") return { error: "Only a submitted referral can be declined." };

  const actingProfile = await getCurrentProfile();
  const { error } = await supabase
    .from("employee_referrals")
    .update({
      status: "declined",
      reviewed_by: actingProfile?.id ?? null,
      reviewed_at: new Date().toISOString(),
      review_notes: parsed.data.review_notes || null,
    })
    .eq("id", referralId);
  if (error) return { error: error.message };

  revalidatePath("/recruitment/referrals");
  revalidatePath("/referrals");
  return { success: true };
}

export async function getReferralResumeUrlAdmin(referralId: string): Promise<{ error: string } | { url: string }> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: referral } = await supabase
    .from("employee_referrals")
    .select("resume_path")
    .eq("id", referralId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!referral?.resume_path) return { error: "No resume on this referral." };

  const { data: signed, error } = await supabase.storage
    .from("resumes")
    .createSignedUrl(referral.resume_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
