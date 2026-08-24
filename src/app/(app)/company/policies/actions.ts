"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { policySchema } from "@/lib/validations/policy";

export type ActionResult = { error: string } | { success: true };

const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

export async function createPolicy(formData: FormData): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const raw = Object.fromEntries(formData.entries());
  const parsed = policySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const file = formData.get("attachment");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_ATTACHMENT_SIZE) return { error: "Attachment must be under 10MB." };

  const body = data.body || null;
  if (!body && !hasFile) return { error: "Provide a body or an attachment." };

  const supabase = await createClient();
  const policyId = crypto.randomUUID();

  // The attachment path is keyed by policy id, and the check constraint
  // requires body/attachment_path not both null at insert time -- so a
  // file-only policy needs the file uploaded (and its path known) before
  // the row is inserted, not after like candidates/resumes can afford to.
  let attachmentPath: string | null = null;
  if (hasFile && file instanceof File) {
    const ext = file.name.split(".").pop() ?? "pdf";
    attachmentPath = `${check.companyId}/${policyId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("policy-attachments").upload(attachmentPath, file);
    if (uploadError) return { error: uploadError.message };
  }

  const { error } = await supabase.from("company_policies").insert({
    id: policyId,
    company_id: check.companyId,
    title: data.title,
    category: data.category || null,
    body,
    attachment_path: attachmentPath,
    is_mandatory: data.is_mandatory,
  });
  if (error) {
    if (attachmentPath) await supabase.storage.from("policy-attachments").remove([attachmentPath]);
    return { error: error.message };
  }

  revalidatePath("/company/policies");
  return { success: true };
}

export async function updatePolicy(policyId: string, formData: FormData): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const raw = Object.fromEntries(formData.entries());
  const parsed = policySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("company_policies")
    .select("body, attachment_path, status, version")
    .eq("id", policyId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Policy not found." };

  const file = formData.get("attachment");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_ATTACHMENT_SIZE) return { error: "Attachment must be under 10MB." };

  const newBody = data.body || null;
  let newAttachmentPath = existing.attachment_path;
  if (hasFile && file instanceof File) {
    const ext = file.name.split(".").pop() ?? "pdf";
    newAttachmentPath = `${check.companyId}/${policyId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("policy-attachments").upload(newAttachmentPath, file);
    if (uploadError) return { error: uploadError.message };
  }

  if (!newBody && !newAttachmentPath) {
    if (hasFile && newAttachmentPath) await supabase.storage.from("policy-attachments").remove([newAttachmentPath]);
    return { error: "A policy needs a body or an attachment." };
  }

  // Editing a still-draft policy needs no version bump -- nobody's
  // acknowledged it yet. Once published, any content change bumps the
  // version so stale acknowledgments surface as "needs re-acknowledgment"
  // without ever touching the original acknowledgment rows.
  const contentChanged = newBody !== existing.body || newAttachmentPath !== existing.attachment_path;
  const nextVersion = existing.status === "published" && contentChanged ? existing.version + 1 : existing.version;

  const { error } = await supabase
    .from("company_policies")
    .update({
      title: data.title,
      category: data.category || null,
      body: newBody,
      attachment_path: newAttachmentPath,
      is_mandatory: data.is_mandatory,
      version: nextVersion,
    })
    .eq("id", policyId);
  if (error) {
    if (hasFile && newAttachmentPath) await supabase.storage.from("policy-attachments").remove([newAttachmentPath]);
    return { error: error.message };
  }

  if (hasFile && existing.attachment_path && existing.attachment_path !== newAttachmentPath) {
    await supabase.storage.from("policy-attachments").remove([existing.attachment_path]);
  }

  revalidatePath("/company/policies");
  revalidatePath("/policies");
  return { success: true };
}

export async function publishPolicy(policyId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("company_policies")
    .select("status")
    .eq("id", policyId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Policy not found." };
  if (existing.status !== "draft") return { error: "Only a draft policy can be published." };

  const actingProfile = await getCurrentProfile();
  const { error } = await supabase
    .from("company_policies")
    .update({ status: "published", published_at: new Date().toISOString(), published_by: actingProfile?.id ?? null })
    .eq("id", policyId);
  if (error) return { error: error.message };

  revalidatePath("/company/policies");
  revalidatePath("/policies");
  return { success: true };
}

export async function archiveOrDeletePolicy(policyId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("company_policies")
    .select("attachment_path")
    .eq("id", policyId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!existing) return { error: "Policy not found." };

  const { error: deleteError } = await supabase.from("company_policies").delete().eq("id", policyId);
  if (!deleteError) {
    if (existing.attachment_path) await supabase.storage.from("policy-attachments").remove([existing.attachment_path]);
    revalidatePath("/company/policies");
    revalidatePath("/policies");
    return { success: true };
  }

  if (deleteError.code === "23503") {
    const { error: archiveError } = await supabase
      .from("company_policies")
      .update({ status: "archived" })
      .eq("id", policyId);
    if (archiveError) return { error: archiveError.message };
    revalidatePath("/company/policies");
    revalidatePath("/policies");
    return { success: true };
  }

  return { error: deleteError.message };
}

export async function acknowledgePolicy(policyId: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { data: policy } = await supabase
    .from("company_policies")
    .select("version")
    .eq("id", policyId)
    .eq("status", "published")
    .maybeSingle();
  if (!policy) return { error: "Policy not found." };

  const { error } = await supabase.from("policy_acknowledgments").insert({
    policy_id: policyId,
    employee_id: profile.id,
    version: policy.version,
  });
  if (error) {
    if (error.code === "23505") return { error: "You've already acknowledged this version." };
    return { error: error.message };
  }

  revalidatePath("/policies");
  revalidatePath("/company/policies");
  return { success: true };
}

export async function getPolicyAttachmentUrl(policyId: string): Promise<{ error: string } | { url: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { data: policy } = await supabase
    .from("company_policies")
    .select("attachment_path")
    .eq("id", policyId)
    .maybeSingle();
  if (!policy?.attachment_path) return { error: "No attachment on this policy." };

  const { data: signed, error } = await supabase.storage
    .from("policy-attachments")
    .createSignedUrl(policy.attachment_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
