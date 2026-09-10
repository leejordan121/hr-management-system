"use server";

import { revalidatePath } from "next/cache";

import { MAX_DOCUMENT_FILE_SIZE_BYTES } from "@/lib/documents/file-size";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { employeeReferralSchema } from "@/lib/validations/referral";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

function fieldsFrom(data: {
  job_position_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone?: string;
  notes?: string;
}) {
  return {
    job_position_id: data.job_position_id,
    candidate_name: data.candidate_name,
    candidate_email: data.candidate_email,
    candidate_phone: data.candidate_phone || null,
    notes: data.notes || null,
  };
}

export async function saveReferral(
  referralId: string | null,
  formData: FormData,
  submit: boolean,
): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const raw = Object.fromEntries(formData.entries());
  const parsed = employeeReferralSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const file = formData.get("resume");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) return { error: "Resume must be under 10MB." };

  const supabase = await createClient();
  const status = submit ? ("submitted" as const) : ("draft" as const);

  if (referralId) {
    const { data: existing } = await supabase
      .from("employee_referrals")
      .select("id, status, resume_path")
      .eq("id", referralId)
      .eq("referrer_id", profile.id)
      .maybeSingle();
    if (!existing) return { error: "Referral not found." };
    if (existing.status !== "draft") {
      return { error: "Only a draft referral can be edited — withdraw it first." };
    }

    let resumePath = existing.resume_path;
    if (hasFile && file instanceof File) {
      const ext = file.name.split(".").pop() ?? "pdf";
      resumePath = `${profile.company_id}/referrals/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("resumes").upload(resumePath, file);
      if (uploadError) return { error: uploadError.message };
    }

    const { error } = await supabase
      .from("employee_referrals")
      .update({ ...fieldsFrom(data), resume_path: resumePath, status })
      .eq("id", referralId);
    if (error) return { error: error.message };

    if (hasFile && existing.resume_path && existing.resume_path !== resumePath) {
      await supabase.storage.from("resumes").remove([existing.resume_path]);
    }
  } else {
    let resumePath: string | null = null;
    if (hasFile && file instanceof File) {
      const ext = file.name.split(".").pop() ?? "pdf";
      resumePath = `${profile.company_id}/referrals/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("resumes").upload(resumePath, file);
      if (uploadError) return { error: uploadError.message };
    }

    const { error } = await supabase.from("employee_referrals").insert({
      ...fieldsFrom(data),
      resume_path: resumePath,
      status,
      company_id: profile.company_id,
      referrer_id: profile.id,
    });
    if (error) {
      if (resumePath) await supabase.storage.from("resumes").remove([resumePath]);
      return { error: error.message };
    }
  }

  revalidatePath("/referrals");
  revalidatePath("/recruitment/referrals");
  return { success: true };
}

export async function submitReferral(referralId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_referrals")
    .select("id, status")
    .eq("id", referralId)
    .eq("referrer_id", profile.id)
    .maybeSingle();
  if (!existing) return { error: "Referral not found." };
  if (existing.status !== "draft") return { error: "Only a draft referral can be submitted." };

  const { error } = await supabase
    .from("employee_referrals")
    .update({ status: "submitted" })
    .eq("id", referralId);
  if (error) return { error: error.message };

  revalidatePath("/referrals");
  revalidatePath("/recruitment/referrals");
  return { success: true };
}

export async function withdrawReferral(referralId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_referrals")
    .select("id, status")
    .eq("id", referralId)
    .eq("referrer_id", profile.id)
    .maybeSingle();
  if (!existing) return { error: "Referral not found." };
  if (existing.status !== "submitted") return { error: "Only a submitted referral can be withdrawn." };

  const { error } = await supabase
    .from("employee_referrals")
    .update({ status: "draft" })
    .eq("id", referralId);
  if (error) return { error: error.message };

  revalidatePath("/referrals");
  revalidatePath("/recruitment/referrals");
  return { success: true };
}

export async function deleteReferral(referralId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_referrals")
    .select("id, status, resume_path")
    .eq("id", referralId)
    .eq("referrer_id", profile.id)
    .maybeSingle();
  if (!existing) return { error: "Referral not found." };
  if (existing.status !== "draft") return { error: "Only a draft referral can be deleted." };

  const { error } = await supabase.from("employee_referrals").delete().eq("id", referralId);
  if (error) return { error: error.message };

  if (existing.resume_path) {
    await supabase.storage.from("resumes").remove([existing.resume_path]);
  }

  revalidatePath("/referrals");
  return { success: true };
}

export async function getOwnReferralResumeUrl(referralId: string): Promise<{ error: string } | { url: string }> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: referral } = await supabase
    .from("employee_referrals")
    .select("resume_path")
    .eq("id", referralId)
    .eq("referrer_id", profile.id)
    .maybeSingle();
  if (!referral?.resume_path) return { error: "No resume on this referral." };

  const { data: signed, error } = await supabase.storage
    .from("resumes")
    .createSignedUrl(referral.resume_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
