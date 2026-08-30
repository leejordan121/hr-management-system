"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheck, Check, Download, Search, SearchX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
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
import { Input } from "@/components/ui/input";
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
  profiles: { full_name: string | null; email: string; employee_number: string | null } | null;
};

export function TeamLeaveManager({ requests }: { requests: TeamLeaveRequestRow[] }) {
  const [reviewing, setReviewing] = useState<{
    request: TeamLeaveRequestRow;
    action: "approved" | "rejected";
  } | null>(null);
  const [search, setSearch] = useState("");
  const t = useTranslations("modules.leave");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.leave");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return requests;
    return requests.filter((r) => {
      const name = r.profiles?.full_name?.toLowerCase() ?? "";
      const email = r.profiles?.email?.toLowerCase() ?? "";
      const employeeNumber = r.profiles?.employee_number?.toLowerCase() ?? "";
      return name.includes(query) || email.includes(query) || employeeNumber.includes(query);
    });
  }, [requests, search]);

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
      <div className="relative w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={tc("searchEmployeePlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{t("leaveType")}</TableHead>
              <TableHead>{t("dates")}</TableHead>
              <TableHead>{t("days")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  {requests.length === 0 ? (
                    <EmptyState
                      icon={CalendarCheck}
                      title={t("noLeaveRequests")}
                      description={t("noLeaveRequestsDescription")}
                    />
                  ) : (
                    <EmptyState
                      icon={SearchX}
                      title={tc("noMatchesTitle")}
                      description={tc("noMatchesDescription")}
                    />
                  )}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">
                    {request.profiles?.full_name ?? request.profiles?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {request.profiles?.employee_number ?? "—"}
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
                      {ts(request.status)}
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
  const t = useTranslations("modules.leave");
  const tc = useTranslations("common");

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
        action === "approved" ? t("leaveRequestApproved") : t("leaveRequestRejected"),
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
            {action === "approved" ? t("approveLeaveRequestTitle") : t("rejectLeaveRequestTitle")}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {request.leave_types?.name} ·{" "}
          {t("dayCount", { count: request.days_count })}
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
                  <FormLabel>{t("notesOptional")}</FormLabel>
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
                  ? tc("saving")
                  : action === "approved"
                    ? tc("approve")
                    : tc("reject")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
