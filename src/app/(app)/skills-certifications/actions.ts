"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { certificationSchema, employeeSkillSchema } from "@/lib/validations/skill";

export type ActionResult = { error: string } | { success: true };

const MAX_CERTIFICATE_SIZE = 10 * 1024 * 1024;

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function addSkill(input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = employeeSkillSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("employee_skills").insert({
    employee_id: check.profile.id,
    skill_id: parsed.data.skill_id,
    proficiency_level: parsed.data.proficiency_level,
    notes: parsed.data.notes || null,
  });
  if (error) {
    if (error.code === "23505") return { error: "You've already added this skill." };
    return { error: error.message };
  }

  revalidatePath("/skills-certifications");
  return { success: true };
}

export async function updateSkill(employeeSkillId: string, input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = employeeSkillSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("employee_skills")
    .update({ proficiency_level: parsed.data.proficiency_level, notes: parsed.data.notes || null })
    .eq("id", employeeSkillId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/skills-certifications");
  return { success: true };
}

export async function removeSkill(employeeSkillId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("employee_skills")
    .delete()
    .eq("id", employeeSkillId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/skills-certifications");
  return { success: true };
}

export async function saveCertification(
  certificationId: string | null,
  formData: FormData,
): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const raw = Object.fromEntries(formData.entries());
  const parsed = certificationSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const file = formData.get("certificate");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_CERTIFICATE_SIZE) return { error: "Certificate file must be under 10MB." };

  const supabase = await createClient();
  const fields = {
    name: data.name,
    issuing_organization: data.issuing_organization || null,
    credential_id: data.credential_id || null,
    issue_date: data.issue_date || null,
    expiry_date: data.expiry_date || null,
    notes: data.notes || null,
  };

  if (certificationId) {
    const { data: existing } = await supabase
      .from("certifications")
      .select("id, certificate_file_path")
      .eq("id", certificationId)
      .eq("employee_id", profile.id)
      .maybeSingle();
    if (!existing) return { error: "Certification not found." };

    let filePath = existing.certificate_file_path;
    if (hasFile && file instanceof File) {
      const ext = file.name.split(".").pop() ?? "pdf";
      filePath = `${profile.company_id}/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("certifications").upload(filePath, file);
      if (uploadError) return { error: uploadError.message };
    }

    const { error } = await supabase
      .from("certifications")
      .update({ ...fields, certificate_file_path: filePath })
      .eq("id", certificationId);
    if (error) return { error: error.message };

    if (hasFile && existing.certificate_file_path && existing.certificate_file_path !== filePath) {
      await supabase.storage.from("certifications").remove([existing.certificate_file_path]);
    }
  } else {
    let filePath: string | null = null;
    if (hasFile && file instanceof File) {
      const ext = file.name.split(".").pop() ?? "pdf";
      filePath = `${profile.company_id}/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("certifications").upload(filePath, file);
      if (uploadError) return { error: uploadError.message };
    }

    const { error } = await supabase.from("certifications").insert({
      ...fields,
      certificate_file_path: filePath,
      company_id: profile.company_id,
      employee_id: profile.id,
    });
    if (error) {
      if (filePath) await supabase.storage.from("certifications").remove([filePath]);
      return { error: error.message };
    }
  }

  revalidatePath("/skills-certifications");
  revalidatePath("/company/skills-certifications");
  return { success: true };
}

export async function deleteCertification(certificationId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("certifications")
    .select("certificate_file_path")
    .eq("id", certificationId)
    .eq("employee_id", check.profile.id)
    .maybeSingle();
  if (!existing) return { error: "Certification not found." };

  const { error } = await supabase.from("certifications").delete().eq("id", certificationId);
  if (error) return { error: error.message };

  if (existing.certificate_file_path) {
    await supabase.storage.from("certifications").remove([existing.certificate_file_path]);
  }

  revalidatePath("/skills-certifications");
  return { success: true };
}

export async function getCertificateUrl(certificationId: string): Promise<{ error: string } | { url: string }> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: cert } = await supabase
    .from("certifications")
    .select("certificate_file_path")
    .eq("id", certificationId)
    .eq("employee_id", check.profile.id)
    .maybeSingle();
  if (!cert?.certificate_file_path) return { error: "No file attached to this certification." };

  const { data: signed, error } = await supabase.storage
    .from("certifications")
    .createSignedUrl(cert.certificate_file_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
