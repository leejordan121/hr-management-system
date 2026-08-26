"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheck, Check, Download, X } from "lucide-react";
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
import {
  LEAVE_REQUEST_STATUS_LABELS,
  type LeaveRequest,
  type LeaveRequestStatus,
} from "@/lib/types/leave";
import { leaveReviewSchema, type LeaveReviewInput } from "@/lib/validations/leave";
import type { VariantProps } from "class-variance-authority";

import { getLeaveAttachmentUrl } from "../actions";
import { reviewLeaveRequest } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<LeaveRequestStatus, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
  cancelled: "outline",
};

type TeamLeaveRequestRow = LeaveRequest & {
  leave_types: { name: string } | null;
  profiles: { full_name: string | null; email: string } | null;
};

export function TeamLeaveManager({ requests }: { requests: TeamLeaveRequestRow[] }) {
  const [reviewing, setReviewing] = useState<{
    request: TeamLeaveRequestRow;
    action: "approved" | "rejected";
  } | null>(null);

  async function handleViewAttachment(requestId: string) {
    const result = await getLeaveAttachmentUrl(requestId);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Leave type</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={CalendarCheck}
                    title="No leave requests"
                    description="Requests from your team will show up here for review."
                  />
                </TableCell>
              </TableRow>
            ) : (
              requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">
                    {request.profiles?.full_name ?? request.profiles?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {request.leave_types?.name ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(`${request.start_date}T00:00:00`).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                    {" – "}
                    {new Date(`${request.end_date}T00:00:00`).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {request.days_count}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[request.status]}>
                      {LEAVE_REQUEST_STATUS_LABELS[request.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {request.attachment_path && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleViewAttachment(request.id)}
                        >
                          <Download />
                        </Button>
                      )}
                      {request.status === "pending" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              setReviewing({ request, action: "approved" })
                            }
                          >
                            <Check className="text-success" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              setReviewing({ request, action: "rejected" })
                            }
                          >
                            <X className="text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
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
  request: TeamLeaveRequestRow;
  action: "approved" | "rejected";
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(leaveReviewSchema),
    defaultValues: { status: action, review_notes: "" },
  });

  function onSubmit(values: LeaveReviewInput) {
    startTransition(async () => {
      const result = await reviewLeaveRequest(request.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(
        action === "approved" ? "Leave request approved" : "Leave request rejected",
      );
      onOpenChange(false);
    });
  }

  const employeeName = request.profiles?.full_name ?? request.profiles?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action === "approved" ? "Approve" : "Reject"} leave request
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {request.leave_types?.name} ·{" "}
          {request.days_count} day{request.days_count === 1 ? "" : "s"}
        </p>
        {request.reason && (
          <p className="rounded-md bg-muted p-3 text-sm">{request.reason}</p>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="review_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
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
                {isPending
                  ? "Saving..."
                  : action === "approved"
                    ? "Approve"
                    : "Reject"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
