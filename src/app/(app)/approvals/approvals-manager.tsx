"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ClipboardCheck, X } from "lucide-react";
import { useState, useTransition } from "react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { APPROVAL_SUBJECT_TYPE_LABELS, type ApprovalSubjectType } from "@/lib/types/approval";
import { approvalDecisionSchema, type ApprovalDecisionInput } from "@/lib/validations/approval";

import { decideFromInbox } from "./actions";

export type PendingApprovalRow = {
  subjectType: ApprovalSubjectType;
  subjectId: string;
  employeeName: string;
  summary: string;
};

export function ApprovalsManager({ rows }: { rows: PendingApprovalRow[] }) {
  const [reviewing, setReviewing] = useState<{
    row: PendingApprovalRow;
    action: "approved" | "rejected";
  } | null>(null);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Details</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={ClipboardCheck}
                    title="Nothing awaiting your approval"
                    description="Requests that need your sign-off across Leave, Expenses, Offboarding, and Time Entries show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={`${row.subjectType}-${row.subjectId}`}>
                  <TableCell>
                    <Badge variant="secondary">{APPROVAL_SUBJECT_TYPE_LABELS[row.subjectType]}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{row.employeeName}</TableCell>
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
      toast.success(action === "approved" ? "Approved" : "Rejected");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action === "approved" ? "Approve" : "Reject"} {APPROVAL_SUBJECT_TYPE_LABELS[row.subjectType].toLowerCase()}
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
