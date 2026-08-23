"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { performanceReviewSchema } from "@/lib/validations/performance-review";

export type ActionResult = { error: string } | { success: true };

async function requireManagerOrAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    return { ok: false as const, error: "You don't have permission to create reviews." };
  }
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

async function upsertRatings(
  supabase: Awaited<ReturnType<typeof createClient>>,
  reviewId: string,
  ratings: Record<string, number>,
) {
  const rows = Object.entries(ratings).map(([category, rating]) => ({
    review_id: reviewId,
    category,
    rating,
  }));
  return supabase.from("performance_review_ratings").upsert(rows, { onConflict: "review_id,category" });
}

export async function createDraftReview(input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = performanceReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: review, error } = await supabase
    .from("performance_reviews")
    .insert({
      company_id: profile.company_id,
      employee_id: data.employee_id,
      reviewer_id: profile.id,
      period: data.period,
      period_start: data.period_start,
      period_end: data.period_end,
      comments: data.comments || null,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  const { error: ratingsError } = await upsertRatings(supabase, review.id, data.ratings);
  if (ratingsError) return { error: ratingsError.message };

  revalidatePath("/reviews/team");
  return { success: true };
}

export async function updateDraftReview(reviewId: string, input: unknown): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const parsed = performanceReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("performance_reviews")
    .update({
      period: data.period,
      period_start: data.period_start,
      period_end: data.period_end,
      comments: data.comments || null,
    })
    .eq("id", reviewId);

  if (error) return { error: error.message };

  const { error: ratingsError } = await upsertRatings(supabase, reviewId, data.ratings);
  if (ratingsError) return { error: ratingsError.message };

  revalidatePath("/reviews/team");
  return { success: true };
}

export async function submitReview(reviewId: string): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("performance_reviews")
    .update({ status: "submitted" })
    .eq("id", reviewId);

  if (error) return { error: error.message };

  revalidatePath("/reviews/team");
  revalidatePath("/reviews");
  return { success: true };
}

export async function deleteDraftReview(reviewId: string): Promise<ActionResult> {
  const check = await requireManagerOrAdmin();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("performance_reviews").delete().eq("id", reviewId);
  if (error) return { error: error.message };

  revalidatePath("/reviews/team");
  return { success: true };
}
