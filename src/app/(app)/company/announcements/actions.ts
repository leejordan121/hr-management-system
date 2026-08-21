"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { announcementSchema } from "@/lib/validations/announcement";

export type ActionResult = { error: string } | { success: true };

export async function createAnnouncement(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").insert({
    company_id: check.companyId,
    branch_id: data.branch_id || null,
    department_id: data.department_id || null,
    title: data.title,
    body: data.body,
    is_pinned: data.is_pinned,
    expires_at: data.expires_at || null,
    created_by: profile?.id ?? null,
  });

  if (error) return { error: error.message };

  revalidatePath("/company/announcements");
  return { success: true };
}

export async function updateAnnouncement(
  announcementId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("announcements")
    .update({
      branch_id: data.branch_id || null,
      department_id: data.department_id || null,
      title: data.title,
      body: data.body,
      is_pinned: data.is_pinned,
      expires_at: data.expires_at || null,
    })
    .eq("id", announcementId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) return { error: error.message };
  if (!updated || updated.length === 0) return { error: "Announcement not found." };

  revalidatePath("/company/announcements");
  return { success: true };
}

export async function deleteAnnouncement(announcementId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", announcementId)
    .eq("company_id", check.companyId)
    .select("id");

  if (error) return { error: error.message };
  if (!deleted || deleted.length === 0) return { error: "Announcement not found." };

  revalidatePath("/company/announcements");
  return { success: true };
}
