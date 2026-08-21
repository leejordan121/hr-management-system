"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Banknote, Check, Download, Receipt, X } from "lucide-react";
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
  EXPENSE_STATUS_LABELS,
  type Expense,
  type ExpenseStatus,
} from "@/lib/types/expense";
import { expenseReviewSchema, type ExpenseReviewInput } from "@/lib/validations/expense";
import type { VariantProps } from "class-variance-authority";

import { getExpenseReceiptUrl } from "../actions";
import { markExpensePaid, reviewExpense } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<ExpenseStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
  paid: "secondary",
};

type TeamExpenseRow = Expense & {
  expense_categories: { name: string } | null;
  profiles: { full_name: string | null; email: string } | null;
};

export function TeamExpensesManager({
  expenses,
  currency,
  canMarkPaid,
}: {
  expenses: TeamExpenseRow[];
  currency: string;
  canMarkPaid: boolean;
}) {
  const [reviewing, setReviewing] = useState<{
    expense: TeamExpenseRow;
    action: "approved" | "rejected";
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  async function handleViewReceipt(expenseId: string) {
    const result = await getExpenseReceiptUrl(expenseId);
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
              <TableHead>Category</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-36" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Receipt}
                    title="No expenses to review"
                    description="Submitted claims from your team will show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              expenses.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="font-medium">
                    {expense.profiles?.full_name ?? expense.profiles?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {expense.expense_categories?.name ?? "—"}
                  </TableCell>
                  <TableCell>{formatAmount(expense.amount)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(`${expense.expense_date}T00:00:00`).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[expense.status]}>
                      {EXPENSE_STATUS_LABELS[expense.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {expense.receipt_path && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleViewReceipt(expense.id)}
                        >
                          <Download />
                        </Button>
                      )}
                      {expense.status === "submitted" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setReviewing({ expense, action: "approved" })}
                          >
                            <Check className="text-success" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setReviewing({ expense, action: "rejected" })}
                          >
                            <X className="text-destructive" />
                          </Button>
                        </>
                      )}
                      {expense.status === "approved" && canMarkPaid && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await markExpensePaid(expense.id);
                              if ("error" in result) toast.error(result.error);
                              else toast.success("Marked as paid");
                            })
                          }
                        >
                          <Banknote />
                        </Button>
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
          key={reviewing.expense.id}
          expense={reviewing.expense}
          action={reviewing.action}
          formatAmount={formatAmount}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  expense,
  action,
  formatAmount,
  onOpenChange,
}: {
  expense: TeamExpenseRow;
  action: "approved" | "rejected";
  formatAmount: (amount: number) => string;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(expenseReviewSchema),
    defaultValues: { status: action, review_notes: "" },
  });

  function onSubmit(values: ExpenseReviewInput) {
    startTransition(async () => {
      const result = await reviewExpense(expense.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(
        action === "approved" ? "Expense approved" : "Expense rejected",
      );
      onOpenChange(false);
    });
  }

  const employeeName = expense.profiles?.full_name ?? expense.profiles?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action === "approved" ? "Approve" : "Reject"} expense
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {expense.expense_categories?.name} ·{" "}
          {formatAmount(expense.amount)}
        </p>
        {expense.description && (
          <p className="rounded-md bg-muted p-3 text-sm">{expense.description}</p>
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
