"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { success: true };

export async function setInquiryReviewed(id: string, isReviewed: boolean): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") return { error: "You don't have permission to do that." };

  const supabase = await createClient();
  const { error } = await supabase.from("contact_inquiries").update({ is_reviewed: isReviewed }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/super-admin/inquiries");
  return { success: true };
}
