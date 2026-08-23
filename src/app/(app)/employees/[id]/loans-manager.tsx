"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HandCoins, Plus } from "lucide-react";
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
  LOAN_STATUS_LABELS,
  LOAN_TYPE_LABELS,
  type EmployeeLoan,
  type LoanInstallment,
  type LoanStatus,
} from "@/lib/types/loan";
import { loanSchema, type LoanInput } from "@/lib/validations/loan";
import type { VariantProps } from "class-variance-authority";

import { createLoan } from "../../payroll/loans/actions";
import { LoanDetailDialog, type LoanRow } from "../../payroll/loans/loans-manager";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const LOAN_STATUS_BADGE_VARIANT: Record<LoanStatus, BadgeVariant> = {
  active: "warning",
  completed: "success",
  cancelled: "outline",
};

export function LoansManager({
  employeeId,
  employeeName,
  loans,
  installmentsByLoanId,
}: {
  employeeId: string;
  employeeName: string;
  loans: EmployeeLoan[];
  installmentsByLoanId: Record<string, LoanInstallment[]>;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [viewingLoan, setViewingLoan] = useState<EmployeeLoan | null>(null);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
    return (amount: number) => formatter.format(amount);
  }, []);

  function outstandingBalance(loan: EmployeeLoan): number {
    const installments = installmentsByLoanId[loan.id] ?? [];
    return installments.filter((i) => i.status === "pending").reduce((sum, i) => sum + i.amount, 0);
  }

  const viewingLoanRow: LoanRow | null = viewingLoan
    ? { ...viewingLoan, employees: { full_name: employeeName, email: employeeName } }
    : null;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)}>
          <Plus />
          New loan
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Principal</TableHead>
              <TableHead>Outstanding</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={HandCoins}
                    title="No loans or advances yet"
                    description="Loans and salary advances issued to this employee will show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              loans.map((loan) => (
                <TableRow key={loan.id} className="cursor-pointer" onClick={() => setViewingLoan(loan)}>
                  <TableCell className="font-medium">{LOAN_TYPE_LABELS[loan.loan_type]}</TableCell>
                  <TableCell className="text-muted-foreground">{formatAmount(loan.principal_amount)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatAmount(outstandingBalance(loan))}</TableCell>
                  <TableCell>
                    <Badge variant={LOAN_STATUS_BADGE_VARIANT[loan.status]}>
                      {LOAN_STATUS_LABELS[loan.status]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <LoanFormDialog key={formOpen ? "open" : "closed"} open={formOpen} onOpenChange={setFormOpen} employeeId={employeeId} />

      {viewingLoanRow && (
        <LoanDetailDialog
          loan={viewingLoanRow}
          installments={installmentsByLoanId[viewingLoanRow.id] ?? []}
          formatAmount={formatAmount}
          onOpenChange={(open) => !open && setViewingLoan(null)}
        />
      )}
    </div>
  );
}

function LoanFormDialog({
  open,
  onOpenChange,
  employeeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(loanSchema),
    defaultValues: {
      employee_id: employeeId,
      loan_type: "loan" as const,
      principal_amount: undefined,
      installment_count: 1,
      start_date: new Date().toISOString().slice(0, 10),
      reason: "",
    },
  });

  const principal = form.watch("principal_amount");
  const count = Number(form.watch("installment_count"));
  const previewAmount =
    typeof principal === "number" && principal > 0 && count > 0 ? principal / count : null;

  function onSubmit(values: LoanInput) {
    startTransition(async () => {
      const result = await createLoan(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Loan created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New loan</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="loan_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select
                    items={{ loan: "Loan", advance: "Advance" }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="loan">Loan</SelectItem>
                      <SelectItem value="advance">Advance</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="principal_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Principal amount</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min={0} step="0.01" value={field.value as number} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="installment_count"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Installments</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min={1} max={60} value={field.value as number} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {previewAmount !== null && (
              <p className="text-sm text-muted-foreground">
                ≈ {previewAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{" "}
                per month × {count} installment{count === 1 ? "" : "s"}, starting the month below.
              </p>
            )}
            <FormField
              control={form.control}
              name="start_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First installment due date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Create loan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
