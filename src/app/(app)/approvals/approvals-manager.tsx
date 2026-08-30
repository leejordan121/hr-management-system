"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ClipboardCheck, Search, SearchX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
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
import type { ApprovalSubjectType } from "@/lib/types/approval";
import { approvalDecisionSchema, type ApprovalDecisionInput } from "@/lib/validations/approval";

import { decideFromInbox } from "./actions";

export type PendingApprovalRow = {
  subjectType: ApprovalSubjectType;
  subjectId: string;
  employeeName: string;
  employeeNumber: string | null;
  summary: string;
};

export function ApprovalsManager({ rows }: { rows: PendingApprovalRow[] }) {
  const [reviewing, setReviewing] = useState<{
    row: PendingApprovalRow;
    action: "approved" | "rejected";
  } | null>(null);
  const [search, setSearch] = useState("");
  const t = useTranslations("modules.approvals");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.approvalSubjectType");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) => {
      const name = row.employeeName.toLowerCase();
      const employeeNumber = row.employeeNumber?.toLowerCase() ?? "";
      return name.includes(query) || employeeNumber.includes(query);
    });
  }, [rows, search]);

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
              <TableHead>{tc("type")}</TableHead>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{t("details")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  {rows.length === 0 ? (
                    <EmptyState
                      icon={ClipboardCheck}
                      title={t("nothingAwaiting")}
                      description={t("nothingAwaitingDescription")}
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
              filtered.map((row) => (
                <TableRow key={`${row.subjectType}-${row.subjectId}`}>
                  <TableCell>
                    <Badge variant="secondary">{tsType(row.subjectType)}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{row.employeeName}</TableCell>
                  <TableCell className="text-muted-foreground">{row.employeeNumber ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{row.summary}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setReviewing({ row, action: "approved" })}
                      >
                        <Check className="text-success" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setReviewing({ row, action: "rejected" })}
                      >
                        <X className="text-destructive" />
                      </Button>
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
          key={`${reviewing.row.subjectType}-${reviewing.row.subjectId}`}
          row={reviewing.row}
          action={reviewing.action}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  row,
  action,
  onOpenChange,
}: {
  row: PendingApprovalRow;
  action: "approved" | "rejected";
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.approvals");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.approvalSubjectType");

  const form = useForm({
    resolver: zodResolver(approvalDecisionSchema),
    defaultValues: {
      subject_type: row.subjectType,
      subject_id: row.subjectId,
      decision: action,
      notes: "",
    },
  });

  function onSubmit(values: ApprovalDecisionInput) {
    startTransition(async () => {
      const result = await decideFromInbox(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(action === "approved" ? t("decisionApproved") : t("decisionRejected"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action === "approved" ? tc("approve") : tc("reject")} {tsType(row.subjectType).toLowerCase()}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {row.employeeName} · {row.summary}
        </p>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="notes"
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
