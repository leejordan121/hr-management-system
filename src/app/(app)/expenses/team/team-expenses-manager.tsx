"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Banknote, Check, Download, Receipt, Search, SearchX, X } from "lucide-react";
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
  profiles: { full_name: string | null; email: string; employee_number: string | null } | null;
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
  const [search, setSearch] = useState("");
  const t = useTranslations("modules.expenses");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.expense");

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return expenses;
    return expenses.filter((e) => {
      const name = e.profiles?.full_name?.toLowerCase() ?? "";
      const email = e.profiles?.email?.toLowerCase() ?? "";
      const employeeNumber = e.profiles?.employee_number?.toLowerCase() ?? "";
      return name.includes(query) || email.includes(query) || employeeNumber.includes(query);
    });
  }, [expenses, search]);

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
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{tc("amount")}</TableHead>
              <TableHead>{tc("date")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-36" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  {expenses.length === 0 ? (
                    <EmptyState
                      icon={Receipt}
                      title={t("noExpensesToReview")}
                      description={t("noExpensesToReviewDescription")}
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
              filtered.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="font-medium">
                    {expense.profiles?.full_name ?? expense.profiles?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {expense.profiles?.employee_number ?? "—"}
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
                      {ts(expense.status)}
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
                              else toast.success(t("markedAsPaid"));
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
  const t = useTranslations("modules.expenses");
  const tc = useTranslations("common");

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
        action === "approved" ? t("expenseApproved") : t("expenseRejected"),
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
            {action === "approved" ? t("approveExpenseTitle") : t("rejectExpenseTitle")}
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
