"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { EmptyState } from "@/components/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Rating } from "@/components/ui/rating";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PerformanceCategory, PerformanceReview } from "@/lib/types/performance-review";
import { PERFORMANCE_CATEGORY_VALUES } from "@/lib/types/performance-review";

export type AppraisalRow = PerformanceReview & {
  reviewer: { full_name: string | null; email: string } | null;
  ratings: { category: PerformanceCategory; rating: number }[];
};

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AppraisalsManager({ reviews }: { reviews: AppraisalRow[] }) {
  const t = useTranslations("modules.employeeDirectory.appraisals");
  const tPeriod = useTranslations("statusLabels.performanceReviewPeriod");
  const tCategory = useTranslations("statusLabels.performanceCategory");
  const [viewingReview, setViewingReview] = useState<AppraisalRow | null>(null);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("period")}</TableHead>
              <TableHead>{t("dates")}</TableHead>
              <TableHead>{t("reviewer")}</TableHead>
              <TableHead>{t("overallScore")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reviews.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={Star}
                    title={t("noAppraisalsTitle")}
                    description={t("noAppraisalsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              reviews.map((review) => (
                <TableRow
                  key={review.id}
                  className="cursor-pointer"
                  onClick={() => setViewingReview(review)}
                >
                  <TableCell className="font-medium">
                    {tPeriod(review.period)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(review.period_start)} – {formatDate(review.period_end)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {review.reviewer?.full_name ?? review.reviewer?.email ?? "—"}
                  </TableCell>
                  <TableCell>
                    {review.overall_score !== null ? `${review.overall_score.toFixed(1)} / 5` : "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {viewingReview && (
        <Dialog open onOpenChange={() => setViewingReview(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {tPeriod(viewingReview.period)} {t("review")}
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {formatDate(viewingReview.period_start)} – {formatDate(viewingReview.period_end)} ·{" "}
              {t("overall")} {viewingReview.overall_score !== null ? viewingReview.overall_score.toFixed(1) : "—"} / 5
            </p>
            <div className="space-y-2">
              {PERFORMANCE_CATEGORY_VALUES.map((category) => {
                const rating = viewingReview.ratings.find((r) => r.category === category)?.rating ?? null;
                return (
                  <div key={category} className="flex items-center justify-between">
                    <span className="text-sm">{tCategory(category)}</span>
                    <Rating value={rating} readOnly />
                  </div>
                );
              })}
            </div>
            {viewingReview.comments && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">{t("managerComments")}</p>
                <div className="rounded-md bg-muted p-3 text-sm">{viewingReview.comments}</div>
              </div>
            )}
            {viewingReview.employee_comments && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">{t("employeeComments")}</p>
                <div className="rounded-md bg-muted p-3 text-sm">{viewingReview.employee_comments}</div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
