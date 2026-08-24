"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Inbox, X } from "lucide-react";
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
  EMPLOYEE_REQUEST_STATUS_LABELS,
  EMPLOYEE_REQUEST_TYPE_LABELS,
  type EmployeeRequestStatus,
} from "@/lib/types/employee-request";
import {
  employeeRequestReviewSchema,
  type EmployeeRequestReviewInput,
} from "@/lib/validations/employee-request";
import type { VariantProps } from "class-variance-authority";

import type { ReviewRequestRow } from "./page";
import { reviewEmployeeRequest } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<EmployeeRequestStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function formatDateTime(d: string): string {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function RequestsReviewManager({ requests }: { requests: ReviewRequestRow[] }) {
  const [reviewing, setReviewing] = useState<{
    request: ReviewRequestRow;
    action: "approved" | "rejected";
  } | null>(null);

  const reviewable = requests.filter((r) => r.status === "submitted");
  const rest = requests.filter((r) => r.status !== "submitted");

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Inbox}
                    title="No requests yet"
                    description="Submitted employee requests from the company will show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              [...reviewable, ...rest].map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">
                    {request.employee?.full_name ?? request.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {EMPLOYEE_REQUEST_TYPE_LABELS[request.request_type]}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{request.title}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(request.created_at)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[request.status]}>
                      {EMPLOYEE_REQUEST_STATUS_LABELS[request.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {request.status === "submitted" && (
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
  request: ReviewRequestRow;
  action: "approved" | "rejected";
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(employeeRequestReviewSchema),
    defaultValues: { status: action, review_notes: "" },
  });

  function onSubmit(values: EmployeeRequestReviewInput) {
    startTransition(async () => {
      const result = await reviewEmployeeRequest(request.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(action === "approved" ? "Request approved" : "Request rejected");
      onOpenChange(false);
    });
  }

  const employeeName = request.employee?.full_name ?? request.employee?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{action === "approved" ? "Approve" : "Reject"} request</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {EMPLOYEE_REQUEST_TYPE_LABELS[request.request_type]} · {request.title}
        </p>
        {request.description && <p className="rounded-md bg-muted p-3 text-sm">{request.description}</p>}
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
                {isPending ? "Saving..." : action === "approved" ? "Approve" : "Reject"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
