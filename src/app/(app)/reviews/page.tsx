import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { PerformanceCategory, PerformanceReview } from "@/lib/types/performance-review";

import { MyReviewsManager } from "./my-reviews-manager";

export type MyReviewRow = PerformanceReview & {
  reviewer: { full_name: string | null; email: string } | null;
  ratings: { category: PerformanceCategory; rating: number }[];
};

export default async function ReviewsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  // RLS already limits this to submitted reviews -- drafts stay private to
  // the reviewer/admin-hr until finalized.
  const { data: reviews } = await supabase
    .from("performance_reviews")
    .select(
      "*, reviewer:profiles!performance_reviews_reviewer_id_fkey(full_name, email), ratings:performance_review_ratings(category, rating)",
    )
    .eq("employee_id", profile.id)
    .order("period_end", { ascending: false })
    .returns<MyReviewRow[]>();

  return (
    <>
      <SiteHeader title={t("/reviews")} />
      <div className="flex-1 p-6">
        <MyReviewsManager reviews={reviews ?? []} />
      </div>
    </>
  );
}
