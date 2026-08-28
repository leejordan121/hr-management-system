import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { PerformanceCategory, PerformanceReview } from "@/lib/types/performance-review";

import { TeamReviewsManager } from "./team-reviews-manager";

export type TeamReviewRow = PerformanceReview & {
  employee: { full_name: string | null; email: string } | null;
  ratings: { category: PerformanceCategory; rating: number }[];
};

export type AssignableEmployee = { id: string; full_name: string | null; email: string };

export default async function TeamReviewsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const supabase = await createClient();

  // RLS narrows this automatically: a manager sees their own authored
  // reviews (any status) plus their reports' submitted reviews; admin/hr
  // see the whole company regardless of status.
  const [{ data: reviews }, { data: assignableEmployees }] = await Promise.all([
    supabase
      .from("performance_reviews")
      .select(
        "*, employee:profiles!performance_reviews_employee_id_fkey(full_name, email), ratings:performance_review_ratings(category, rating)",
      )
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<TeamReviewRow[]>(),
    isAdminOrHr
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("company_id", profile.company_id)
          .order("full_name")
          .returns<AssignableEmployee[]>()
      : supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("manager_id", profile.id)
          .order("full_name")
          .returns<AssignableEmployee[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/reviews/team")} />
      <div className="flex-1 p-6">
        <TeamReviewsManager
          reviews={reviews ?? []}
          assignableEmployees={assignableEmployees ?? []}
          selfId={profile.id}
        />
      </div>
    </>
  );
}
