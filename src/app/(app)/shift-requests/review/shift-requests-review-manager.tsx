"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Check, Inbox, X } from "lucide-react";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { ShiftChangeRequestStatus } from "@/lib/types/shift-assignment";
import {
  shiftChangeReviewSchema,
  type ShiftChangeReviewInput,
} from "@/lib/validations/shift-assignment";
import type { VariantProps } from "class-variance-authority";

import type { ShiftRequestRow } from "../page";
import { reviewShiftChangeRequest } from "./actions";

type ReviewRow = ShiftRequestRow & {
  employee: (ShiftRequestRow["employee"] & { employee_number: string | null }) | null;
  requester: { full_name: string | null; email: string } | null;
};

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<ShiftChangeRequestStatus, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
  cancelled: "outline",
};

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function ShiftRequestsReviewManager({ requests }: { requests: ReviewRow[] }) {
  const [reviewing, setReviewing] = useState<{ request: ReviewRow; action: "approved" | "rejected" } | null>(null);
  const t = useTranslations("modules.shiftRequests");
  const tc = useTranslations("common");
  const tsStatus = useTranslations("statusLabels.shiftChangeRequestStatus");

  const pending = requests.filter((r) => r.status === "pending");
  const rest = requests.filter((r) => r.status !== "pending");

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("shiftChange")}</TableHead>
              <TableHead>{t("effectiveDate")}</TableHead>
              <TableHead>{t("requestedBy")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState icon={Inbox} title={t("noRequestsTitle")} description={t("reviewNoRequestsDescription")} />
                </TableCell>
              </TableRow>
            ) : (
              [...pending, ...rest].map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">
                    {request.employee?.full_name ?? request.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      {request.current_shift?.name ?? t("none")}
                      <ArrowRight className="size-3.5" />
                      {request.requested_shift?.name ?? t("none")}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(request.effective_date)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {request.requester?.full_name ?? request.requester?.email ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[request.status]}>{tsStatus(request.status)}</Badge>
                  </TableCell>
                  <TableCell>
                    {request.status === "pending" && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setReviewing({ request, action: "approved" })}
                        >
                          <Check className="text-success" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setReviewing({ request, action: "rejected" })}
                        >
                          <X className="text-destructive" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {reviewing && (
        <ReviewDialog
          key={reviewing.request.id}
          request={reviewing.request}
          action={reviewing.action}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  request,
  action,
  onOpenChange,
}: {
  request: ReviewRow;
  action: "approved" | "rejected";
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.shiftRequests");
  const tc = useTranslations("common");

  const form = useForm({
    resolver: zodResolver(shiftChangeReviewSchema),
    defaultValues: { status: action, review_notes: "" },
  });

  function onSubmit(values: ShiftChangeReviewInput) {
    startTransition(async () => {
      const result = await reviewShiftChangeRequest(request.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(action === "approved" ? t("requestApproved") : t("requestRejected"));
      onOpenChange(false);
    });
  }

  const employeeName = request.employee?.full_name ?? request.employee?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{action === "approved" ? t("approveRequestTitle") : t("rejectRequestTitle")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {request.current_shift?.name ?? t("none")} → {request.requested_shift?.name ?? t("none")} ·{" "}
          {formatDate(request.effective_date)}
        </p>
        {request.reason && <p className="rounded-md bg-muted p-3 text-sm">{request.reason}</p>}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="review_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("notesOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="submit"
                variant={action === "rejected" ? "destructive" : "default"}
                disabled={isPending}
              >
                {isPending ? tc("saving") : action === "approved" ? tc("approve") : tc("reject")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
