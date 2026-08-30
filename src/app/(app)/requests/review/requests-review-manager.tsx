"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Inbox, Search, SearchX, X } from "lucide-react";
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
  const [viewing, setViewing] = useState<ReviewRequestRow | null>(null);
  const [search, setSearch] = useState("");
  const t = useTranslations("modules.employeeRequests");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.employeeRequestType");
  const tsStatus = useTranslations("statusLabels.employeeRequestStatus");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return requests;
    return requests.filter((r) => {
      const name = r.employee?.full_name?.toLowerCase() ?? "";
      const email = r.employee?.email?.toLowerCase() ?? "";
      const employeeNumber = r.employee?.employee_number?.toLowerCase() ?? "";
      return name.includes(query) || email.includes(query) || employeeNumber.includes(query);
    });
  }, [requests, search]);

  const reviewable = filtered.filter((r) => r.status === "submitted");
  const rest = filtered.filter((r) => r.status !== "submitted");

  return (
    <div className="space-y-4">
      <div className="relative w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={t("searchEmployeePlaceholder")}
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
              <TableHead>{tc("type")}</TableHead>
              <TableHead>{tc("title")}</TableHead>
              <TableHead>{t("submittedDate")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  {requests.length === 0 ? (
                    <EmptyState
                      icon={Inbox}
                      title={t("noRequests")}
                      description={t("reviewNoRequestsDescription")}
                    />
                  ) : (
                    <EmptyState
                      icon={SearchX}
                      title={t("noMatchesTitle")}
                      description={t("noMatchesDescription")}
                    />
                  )}
                </TableCell>
              </TableRow>
            ) : (
              [...reviewable, ...rest].map((request) => (
                <TableRow
                  key={request.id}
                  className="cursor-pointer"
                  onClick={() => setViewing(request)}
                >
                  <TableCell className="font-medium">
                    {request.employee?.full_name ?? request.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {request.employee?.employee_number ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {tsType(request.request_type)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{request.title}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(request.created_at)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[request.status]}>
                      {tsStatus(request.status)}
                    </Badge>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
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

      {viewing && (
        <RequestDetailDialog
          request={viewing}
          onOpenChange={(open) => !open && setViewing(null)}
        />
      )}
    </div>
  );
}

function RequestDetailDialog({
  request,
  onOpenChange,
}: {
  request: ReviewRequestRow;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("modules.employeeRequests");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.employeeRequestType");
  const tsStatus = useTranslations("statusLabels.employeeRequestStatus");

  const employeeName = request.employee?.full_name ?? request.employee?.email ?? "—";

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{request.title}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {tsType(request.request_type)} · {formatDateTime(request.created_at)}
        </p>
        <div>
          <Badge variant={STATUS_BADGE_VARIANT[request.status]}>{tsStatus(request.status)}</Badge>
        </div>
        {request.description && (
          <p className="rounded-md bg-muted p-3 text-sm">{request.description}</p>
        )}
        {request.review_notes && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">{tc("notes")}</p>
            <p className="rounded-md bg-muted p-3 text-sm">{request.review_notes}</p>
          </div>
        )}
        {request.reviewed_at && (
          <p className="text-xs text-muted-foreground">
            {t("reviewedOn", { date: formatDateTime(request.reviewed_at) })}
          </p>
        )}
      </DialogContent>
    </Dialog>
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
  const t = useTranslations("modules.employeeRequests");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.employeeRequestType");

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
          {employeeName} · {tsType(request.request_type)} · {request.title}
        </p>
        {request.description && <p className="rounded-md bg-muted p-3 text-sm">{request.description}</p>}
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
