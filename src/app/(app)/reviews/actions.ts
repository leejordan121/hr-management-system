"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { success: true };

const commentSchema = z.union([z.literal(""), z.string().trim().max(2000)]);

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function updateMyReviewComment(reviewId: string, comment: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const parsed = commentSchema.safeParse(comment);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("performance_reviews")
    .update({ employee_comments: parsed.data || null })
    .eq("id", reviewId);

  if (error) return { error: error.message };

  revalidatePath("/reviews");
  revalidatePath("/reviews/team");
  return { success: true };
}
