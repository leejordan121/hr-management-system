"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Pencil, Plus, Receipt, Send, Trash2, Undo2 } from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  type ExpenseCategory,
  type ExpenseStatus,
} from "@/lib/types/expense";
import { expenseSchema, type ExpenseInput } from "@/lib/validations/expense";
import type { VariantProps } from "class-variance-authority";

import {
  deleteExpense,
  getExpenseReceiptUrl,
  saveExpense,
  submitExpense,
  withdrawExpense,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<ExpenseStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
  paid: "secondary",
};

type ExpenseRow = Expense & { expense_categories: { name: string } | null };

export function MyExpensesManager({
  categories,
  expenses,
  currency,
}: {
  categories: ExpenseCategory[];
  expenses: ExpenseRow[];
  currency: string;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<ExpenseRow | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);
  const t = useTranslations("modules.expenses");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.expense");

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  function openCreate() {
    setEditingExpense(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(expense: ExpenseRow) {
    setEditingExpense(expense);
    setFormOpen(true);
  }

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
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newExpense")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("date")}</TableHead>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{tc("amount")}</TableHead>
              <TableHead>{tc("description")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Receipt}
                    title={t("noExpenses")}
                    description={t("noExpensesDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              expenses.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="text-muted-foreground">
                    {new Date(`${expense.expense_date}T00:00:00`).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="font-medium">
                    {expense.expense_categories?.name ?? "—"}
                  </TableCell>
                  <TableCell>{formatAmount(expense.amount)}</TableCell>
                  <TableCell className="max-w-64 truncate text-muted-foreground">
                    {expense.description ?? "—"}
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
                      {expense.status === "draft" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEdit(expense)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await submitExpense(expense.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success(t("expenseSubmitted"));
                              })
                            }
                          >
                            <Send />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeletingExpense(expense)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </>
                      )}
                      {(expense.status === "submitted" || expense.status === "rejected") && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await withdrawExpense(expense.id);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(t("expenseWithdrawn"));
                            })
                          }
                        >
                          <Undo2 />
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

      <ExpenseFormDialog
        key={editingExpense?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        categories={categories}
        expense={editingExpense}
      />

      <Dialog
        open={!!deletingExpense}
        onOpenChange={(open) => !open && setDeletingExpense(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteExpenseTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteExpenseConfirm")}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingExpense(null)}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingExpense) return;
                  const result = await deleteExpense(deletingExpense.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("expenseDeleted"));
                    setDeletingExpense(null);
                  }
                })
              }
            >
              {tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ExpenseFormDialog({
  open,
  onOpenChange,
  categories,
  expense,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: ExpenseCategory[];
  expense: ExpenseRow | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const t = useTranslations("modules.expenses");
  const tc = useTranslations("common");

  const form = useForm({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      category_id: expense?.category_id ?? "",
      amount: expense?.amount ?? undefined,
      expense_date: expense?.expense_date ?? "",
      description: expense?.description ?? "",
    },
  });

  const categoryItems = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  function submitForm(values: ExpenseInput, submit: boolean) {
    startTransition(async () => {
      const formData = new FormData();
      if (expense) formData.set("id", expense.id);
      formData.set("category_id", values.category_id);
      formData.set("amount", String(values.amount));
      formData.set("expense_date", values.expense_date);
      formData.set("description", values.description ?? "");
      formData.set("submit", submit ? "true" : "false");
      if (selectedFile) formData.set("receipt", selectedFile);

      const result = await saveExpense(formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(submit ? t("expenseSubmitted") : t("draftSaved"));
      form.reset();
      setSelectedFile(null);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{expense ? t("editExpense") : t("newExpense")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4">
            <FormField
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("category")}</FormLabel>
                  <Select
                    items={categoryItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("chooseCategory")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tc("amount")}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        step={0.01}
                        value={field.value as number}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expense_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tc("date")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("description")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-1">
              <label className="text-sm font-medium">{t("receiptOptional")}</label>
              <input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm"
              />
              <p className="text-xs text-muted-foreground">{tc("upTo10mb")}</p>
            </div>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, false))}
              >
                {t("saveDraft")}
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, true))}
              >
                {isPending ? tc("saving") : tc("submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
