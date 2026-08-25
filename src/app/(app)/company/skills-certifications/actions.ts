"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { skillSchema } from "@/lib/validations/skill";

export type ActionResult = { error: string } | { success: true };

export async function createSkill(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = skillSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("skills").insert({
    company_id: check.companyId,
    name: parsed.data.name,
    category: parsed.data.category,
  });
  if (error) {
    if (error.code === "23505") return { error: "This skill already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/skills-certifications");
  return { success: true };
}

export async function updateSkillCatalog(skillId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = skillSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("skills")
    .update({ name: parsed.data.name, category: parsed.data.category })
    .eq("id", skillId)
    .eq("company_id", check.companyId);
  if (error) {
    if (error.code === "23505") return { error: "This skill already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/skills-certifications");
  revalidatePath("/skills-certifications");
  return { success: true };
}

export async function setSkillActive(skillId: string, isActive: boolean): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("skills")
    .update({ is_active: isActive })
    .eq("id", skillId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath("/company/skills-certifications");
  revalidatePath("/skills-certifications");
  return { success: true };
}

export async function archiveOrDeleteSkill(skillId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error: deleteError } = await supabase
    .from("skills")
    .delete()
    .eq("id", skillId)
    .eq("company_id", check.companyId);
  if (!deleteError) {
    revalidatePath("/company/skills-certifications");
    return { success: true };
  }

  if (deleteError.code === "23503") {
    const { error: deactivateError } = await supabase
      .from("skills")
      .update({ is_active: false })
      .eq("id", skillId);
    if (deactivateError) return { error: deactivateError.message };
    revalidatePath("/company/skills-certifications");
    revalidatePath("/skills-certifications");
    return { success: true };
  }

  return { error: deleteError.message };
}

export async function getCertificateUrlAdmin(certificationId: string): Promise<{ error: string } | { url: string }> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: cert } = await supabase
    .from("certifications")
    .select("certificate_file_path")
    .eq("id", certificationId)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!cert?.certificate_file_path) return { error: "No file attached to this certification." };

  const { data: signed, error } = await supabase.storage
    .from("certifications")
    .createSignedUrl(cert.certificate_file_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
