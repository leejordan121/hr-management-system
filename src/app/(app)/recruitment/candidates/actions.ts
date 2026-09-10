"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { MAX_DOCUMENT_FILE_SIZE_BYTES } from "@/lib/documents/file-size";
import { createClient } from "@/lib/supabase/server";
import { candidateSchema, candidateStatusSchema } from "@/lib/validations/recruitment";

export type ActionResult = { error: string } | { success: true };

function fieldsFrom(data: ReturnType<typeof candidateSchema.parse>) {
  return {
    job_position_id: data.job_position_id,
    name: data.name,
    email: data.email,
    phone: data.phone || null,
    skills: data.skills || null,
    experience: data.experience || null,
    education: data.education || null,
    source: data.source || null,
    interview_notes: data.interview_notes || null,
  };
}

export async function createCandidate(formData: FormData): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const raw = Object.fromEntries(formData.entries());
  const parsed = candidateSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const file = formData.get("resume");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return { error: "Resume must be under 10MB." };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("candidates")
    .insert({
      company_id: check.companyId,
      ...fieldsFrom(parsed.data),
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  if (hasFile) {
    const ext = file.name.split(".").pop() ?? "pdf";
    const path = `${check.companyId}/${created.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("resumes").upload(path, file);
    if (uploadError) return { error: uploadError.message };

    const { error: linkError } = await supabase
      .from("candidates")
      .update({ resume_path: path })
      .eq("id", created.id);
    if (linkError) return { error: linkError.message };
  }

  revalidatePath("/recruitment/candidates");
  return { success: true };
}

export async function updateCandidate(candidateId: string, formData: FormData): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const raw = Object.fromEntries(formData.entries());
  const parsed = candidateSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("candidates")
    .select("resume_path")
    .eq("id", candidateId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Candidate not found." };

  const file = formData.get("resume");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return { error: "Resume must be under 10MB." };
  }

  let resumePath: string | null = null;
  if (hasFile) {
    const ext = file.name.split(".").pop() ?? "pdf";
    const path = `${check.companyId}/${candidateId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("resumes").upload(path, file);
    if (uploadError) return { error: uploadError.message };
    resumePath = path;
  }

  const { error } = await supabase
    .from("candidates")
    .update({ ...fieldsFrom(parsed.data), ...(resumePath ? { resume_path: resumePath } : {}) })
    .eq("id", candidateId);

  if (error) {
    if (resumePath) await supabase.storage.from("resumes").remove([resumePath]);
    return { error: error.message };
  }

  if (resumePath && existing.resume_path && existing.resume_path !== resumePath) {
    await supabase.storage.from("resumes").remove([existing.resume_path]);
  }

  revalidatePath("/recruitment/candidates");
  return { success: true };
}

export async function updateCandidateStatus(candidateId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = candidateStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("candidates")
    .update({ status: parsed.data.status })
    .eq("id", candidateId);

  if (error) return { error: error.message };

  revalidatePath("/recruitment/candidates");
  return { success: true };
}

export async function deleteCandidate(candidateId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("candidates")
    .select("resume_path")
    .eq("id", candidateId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Candidate not found." };

  const { error } = await supabase.from("candidates").delete().eq("id", candidateId);
  if (error) return { error: error.message };

  if (existing.resume_path) {
    await supabase.storage.from("resumes").remove([existing.resume_path]);
  }

  revalidatePath("/recruitment/candidates");
  return { success: true };
}

export async function getResumeSignedUrl(candidateId: string): Promise<{ error: string } | { url: string }> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: candidate } = await supabase
    .from("candidates")
    .select("resume_path")
    .eq("id", candidateId)
    .eq("company_id", check.companyId)
    .maybeSingle();

  if (!candidate?.resume_path) return { error: "No resume on this candidate." };

  const { data: signed, error } = await supabase.storage
    .from("resumes")
    .createSignedUrl(candidate.resume_path, 60);

  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
