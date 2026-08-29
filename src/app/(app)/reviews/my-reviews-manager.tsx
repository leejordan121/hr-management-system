"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { PERFORMANCE_CATEGORY_VALUES } from "@/lib/types/performance-review";

import type { MyReviewRow } from "./page";
import { updateMyReviewComment } from "./actions";

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyReviewsManager({ reviews }: { reviews: MyReviewRow[] }) {
  const t = useTranslations("modules.reviews");
  const tPeriod = useTranslations("statusLabels.performanceReviewPeriod");
  const [viewingReview, setViewingReview] = useState<MyReviewRow | null>(null);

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
                    title={t("noReviewsTitle")}
                    description={t("noReviewsDescription")}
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
        <ReviewDetailDialog
          key={viewingReview.id}
          review={viewingReview}
          onOpenChange={() => setViewingReview(null)}
        />
      )}
    </div>
  );
}

function ReviewDetailDialog({
  review,
  onOpenChange,
}: {
  review: MyReviewRow;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("modules.reviews");
  const tc = useTranslations("common");
  const tPeriod = useTranslations("statusLabels.performanceReviewPeriod");
  const tCategory = useTranslations("statusLabels.performanceCategory");
  const ratingsByCategory = Object.fromEntries(review.ratings.map((r) => [r.category, r.rating]));
  const [comment, setComment] = useState(review.employee_comments ?? "");
  const [isPending, startTransition] = useTransition();
  const dirty = comment !== (review.employee_comments ?? "");

  function save() {
    startTransition(async () => {
      const result = await updateMyReviewComment(review.id, comment);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("commentSaved"));
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{tPeriod(review.period)} {t("review")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {formatDate(review.period_start)} – {formatDate(review.period_end)} · {t("overall")}{" "}
          {review.overall_score !== null ? review.overall_score.toFixed(1) : "—"} / 5
        </p>
        <div className="space-y-2">
          {PERFORMANCE_CATEGORY_VALUES.map((category) => (
            <div key={category} className="flex items-center justify-between">
              <span className="text-sm">{tCategory(category)}</span>
              <Rating value={ratingsByCategory[category] ?? null} readOnly />
            </div>
          ))}
        </div>
        {review.comments && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">{t("managerComments")}</p>
            <div className="rounded-md bg-muted p-3 text-sm">{review.comments}</div>
          </div>
        )}
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">{t("yourComments")}</p>
          <Textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("commentsPlaceholder")}
          />
          {dirty && (
            <div className="mt-2 flex justify-end">
              <Button size="sm" disabled={isPending} onClick={save}>
                {isPending ? tc("saving") : tc("save")}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
