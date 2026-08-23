"use client";

import { Star } from "lucide-react";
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
import {
  PERFORMANCE_CATEGORY_LABELS,
  PERFORMANCE_CATEGORY_VALUES,
  PERFORMANCE_REVIEW_PERIOD_LABELS,
} from "@/lib/types/performance-review";

import type { MyReviewRow } from "./page";

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyReviewsManager({ reviews }: { reviews: MyReviewRow[] }) {
  const [viewingReview, setViewingReview] = useState<MyReviewRow | null>(null);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Reviewer</TableHead>
              <TableHead>Overall score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reviews.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={Star}
                    title="No reviews yet"
                    description="Completed performance reviews will show up here once submitted."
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
                    {PERFORMANCE_REVIEW_PERIOD_LABELS[review.period]}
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
        <ReviewDetailDialog review={viewingReview} onOpenChange={() => setViewingReview(null)} />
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
  const ratingsByCategory = Object.fromEntries(review.ratings.map((r) => [r.category, r.rating]));

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{PERFORMANCE_REVIEW_PERIOD_LABELS[review.period]} review</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {formatDate(review.period_start)} – {formatDate(review.period_end)} · Overall{" "}
          {review.overall_score !== null ? review.overall_score.toFixed(1) : "—"} / 5
        </p>
        <div className="space-y-2">
          {PERFORMANCE_CATEGORY_VALUES.map((category) => (
            <div key={category} className="flex items-center justify-between">
              <span className="text-sm">{PERFORMANCE_CATEGORY_LABELS[category]}</span>
              <Rating value={ratingsByCategory[category] ?? null} readOnly />
            </div>
          ))}
        </div>
        {review.comments && (
          <div className="rounded-md bg-muted p-3 text-sm">{review.comments}</div>
        )}
      </DialogContent>
    </Dialog>
  );
}
