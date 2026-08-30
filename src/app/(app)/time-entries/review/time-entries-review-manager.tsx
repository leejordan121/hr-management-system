"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Clock, Search, SearchX, X } from "lucide-react";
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
import type { TimeEntryStatus } from "@/lib/types/time-entry";
import {
  timeEntryReviewSchema,
  type TimeEntryReviewInput,
} from "@/lib/validations/time-entry";
import type { VariantProps } from "class-variance-authority";

import type { ReviewTimeEntryRow } from "./page";
import { reviewTimeEntry } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<TimeEntryStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function formatDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function TimeEntriesReviewManager({ entries }: { entries: ReviewTimeEntryRow[] }) {
  const t = useTranslations("modules.timeEntries.review");
  const tc = useTranslations("common");
  const tTask = useTranslations("modules.timeEntries");
  const tStatus = useTranslations("statusLabels.expense");
  const [reviewing, setReviewing] = useState<{
    entry: ReviewTimeEntryRow;
    action: "approved" | "rejected";
  } | null>(null);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter((e) => {
      const name = e.employee?.full_name?.toLowerCase() ?? "";
      const email = e.employee?.email?.toLowerCase() ?? "";
      const employeeNumber = e.employee?.employee_number?.toLowerCase() ?? "";
      return name.includes(query) || email.includes(query) || employeeNumber.includes(query);
    });
  }, [entries, search]);

  const reviewable = filtered.filter((e) => e.status === "submitted");
  const rest = filtered.filter((e) => e.status !== "submitted");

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
              <TableHead>{t("employee")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{tTask("date")}</TableHead>
              <TableHead>{tTask("task")}</TableHead>
              <TableHead>{tTask("hours")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  {entries.length === 0 ? (
                    <EmptyState
                      icon={Clock}
                      title={t("noEntriesTitle")}
                      description={t("noEntriesDescription")}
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
              [...reviewable, ...rest].map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="font-medium">
                    {entry.employee?.full_name ?? entry.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {entry.employee?.employee_number ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(entry.entry_date)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {entry.task?.title ?? "—"}
                  </TableCell>
                  <TableCell>{entry.hours}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[entry.status]}>
                      {tStatus(entry.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {entry.status === "submitted" && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setReviewing({ entry, action: "approved" })}
                        >
                          <Check className="text-success" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setReviewing({ entry, action: "rejected" })}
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
          key={reviewing.entry.id}
          entry={reviewing.entry}
          action={reviewing.action}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  entry,
  action,
  onOpenChange,
}: {
  entry: ReviewTimeEntryRow;
  action: "approved" | "rejected";
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("modules.timeEntries.review");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(timeEntryReviewSchema),
    defaultValues: { status: action, review_notes: "" },
  });

  function onSubmit(values: TimeEntryReviewInput) {
    startTransition(async () => {
      const result = await reviewTimeEntry(entry.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(action === "approved" ? t("entryApproved") : t("entryRejected"));
      onOpenChange(false);
    });
  }

  const employeeName = entry.employee?.full_name ?? entry.employee?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{action === "approved" ? t("approveTimeEntry") : t("rejectTimeEntry")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {formatDate(entry.entry_date)} · {entry.hours}h
          {entry.task?.title ? ` · ${entry.task.title}` : ""}
        </p>
        {entry.description && (
          <p className="rounded-md bg-muted p-3 text-sm">{entry.description}</p>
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
                {isPending ? tc("saving") : action === "approved" ? t("approve") : t("reject")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
