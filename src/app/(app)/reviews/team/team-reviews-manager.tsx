"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MoreHorizontal, Plus, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Rating } from "@/components/ui/rating";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  PERFORMANCE_CATEGORY_VALUES,
  type PerformanceReviewStatus,
} from "@/lib/types/performance-review";
import {
  performanceReviewSchema,
  type PerformanceReviewInput,
} from "@/lib/validations/performance-review";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, TeamReviewRow } from "./page";
import {
  createDraftReview,
  deleteDraftReview,
  submitReview,
  updateDraftReview,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<PerformanceReviewStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "success",
};

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const DEFAULT_RATINGS = Object.fromEntries(
  PERFORMANCE_CATEGORY_VALUES.map((c) => [c, 3]),
) as Record<(typeof PERFORMANCE_CATEGORY_VALUES)[number], number>;

const PERFORMANCE_REVIEW_PERIOD_VALUES = ["monthly", "quarterly", "half_year", "annual"] as const;

export function TeamReviewsManager({
  reviews,
  assignableEmployees,
  selfId,
}: {
  reviews: TeamReviewRow[];
  assignableEmployees: AssignableEmployee[];
  selfId: string;
}) {
  const t = useTranslations("modules.reviews.team");
  const tc = useTranslations("common");
  const tPeriod = useTranslations("statusLabels.performanceReviewPeriod");
  const tStatus = useTranslations("statusLabels.performanceReviewStatus");
  const [formOpen, setFormOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<TeamReviewRow | null>(null);
  const [viewingReview, setViewingReview] = useState<TeamReviewRow | null>(null);
  const [deletingReview, setDeletingReview] = useState<TeamReviewRow | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingReview(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(review: TeamReviewRow) {
    setEditingReview(review);
    setFormOpen(true);
  }

  function handleSubmit(review: TeamReviewRow) {
    startTransition(async () => {
      const result = await submitReview(review.id);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("reviewSubmitted"));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate} disabled={assignableEmployees.length === 0}>
          <Plus />
          {t("newReview")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employee")}</TableHead>
              <TableHead>{t("period")}</TableHead>
              <TableHead>{t("dates")}</TableHead>
              <TableHead>{t("overallScore")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {reviews.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Star}
                    title={t("noReviewsTitle")}
                    description={t("noReviewsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              reviews.map((review) => {
                const isDraft = review.status === "draft";
                const canManage = review.reviewer_id === selfId;
                return (
                  <TableRow
                    key={review.id}
                    className="cursor-pointer"
                    onClick={() => setViewingReview(review)}
                  >
                    <TableCell className="font-medium">
                      {review.employee?.full_name ?? review.employee?.email ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {tPeriod(review.period)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(review.period_start)} – {formatDate(review.period_end)}
                    </TableCell>
                    <TableCell>
                      {review.overall_score !== null ? review.overall_score.toFixed(1) : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[review.status]}>
                        {tStatus(review.status)}
                      </Badge>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {isDraft && canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(review)}>{tc("edit")}</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleSubmit(review)}>
                              {t("submit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingReview(review)}
                            >
                              {tc("delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <ReviewFormDialog
        key={editingReview?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        review={editingReview}
        assignableEmployees={assignableEmployees}
      />

      {viewingReview && (
        <ReviewDetailDialog review={viewingReview} onOpenChange={() => setViewingReview(null)} />
      )}

      <Dialog open={!!deletingReview} onOpenChange={(open) => !open && setDeletingReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteReview")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", {
              name: deletingReview?.employee?.full_name ?? deletingReview?.employee?.email ?? "",
            })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingReview(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingReview) return;
                  const result = await deleteDraftReview(deletingReview.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("reviewDeleted"));
                    setDeletingReview(null);
                  }
                })
              }
            >
              {tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewDetailDialog({
  review,
  onOpenChange,
}: {
  review: TeamReviewRow;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("modules.reviews");
  const tTeam = useTranslations("modules.reviews.team");
  const tPeriod = useTranslations("statusLabels.performanceReviewPeriod");
  const tCategory = useTranslations("statusLabels.performanceCategory");
  const ratingsByCategory = Object.fromEntries(review.ratings.map((r) => [r.category, r.rating]));

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {review.employee?.full_name ?? review.employee?.email} ·{" "}
            {tPeriod(review.period)}
          </DialogTitle>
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
        {review.employee_comments && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">{tTeam("employeeComments")}</p>
            <div className="rounded-md bg-muted p-3 text-sm">{review.employee_comments}</div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReviewFormDialog({
  open,
  onOpenChange,
  review,
  assignableEmployees,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  review: TeamReviewRow | null;
  assignableEmployees: AssignableEmployee[];
}) {
  const t = useTranslations("modules.reviews.team");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.performanceCategory");
  const tPeriod = useTranslations("statusLabels.performanceReviewPeriod");
  const [isPending, startTransition] = useTransition();

  const employeeItems = Object.fromEntries(
    assignableEmployees.map((e) => [e.id, e.full_name ?? e.email]),
  );

  const existingRatings = review
    ? Object.fromEntries(review.ratings.map((r) => [r.category, r.rating]))
    : {};

  const form = useForm({
    resolver: zodResolver(performanceReviewSchema),
    defaultValues: {
      employee_id: review?.employee_id ?? "",
      period: review?.period ?? "quarterly",
      period_start: review?.period_start ?? "",
      period_end: review?.period_end ?? "",
      comments: review?.comments ?? "",
      ratings: { ...DEFAULT_RATINGS, ...existingRatings },
    },
  });

  function onSubmit(values: PerformanceReviewInput) {
    startTransition(async () => {
      const result = review
        ? await updateDraftReview(review.id, values)
        : await createDraftReview(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(review ? t("draftUpdated") : t("draftCreated"));
      onOpenChange(false);
    });
  }

  const periodItems = Object.fromEntries(
    PERFORMANCE_REVIEW_PERIOD_VALUES.map((p) => [p, tPeriod(p)]),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{review ? t("editDraftReview") : t("newPerformanceReview")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="employee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("employee")}</FormLabel>
                  <Select
                    items={employeeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!!review}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("chooseEmployee")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {assignableEmployees.map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          {employee.full_name ?? employee.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="period"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("reviewPeriod")}</FormLabel>
                  <Select
                    items={periodItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PERFORMANCE_REVIEW_PERIOD_VALUES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {tPeriod(value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="period_start"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("periodStart")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="period_end"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("periodEnd")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="space-y-2 rounded-md border p-3">
              {PERFORMANCE_CATEGORY_VALUES.map((category) => (
                <FormField
                  key={category}
                  control={form.control}
                  name={`ratings.${category}`}
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-2 space-y-0">
                      <FormLabel className="font-normal">
                        {tCategory(category)}
                      </FormLabel>
                      <FormControl>
                        <Rating value={field.value} onChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              ))}
            </div>
            <FormField
              control={form.control}
              name="comments"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("commentsOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : review ? t("saveDraft") : t("createDraft")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
