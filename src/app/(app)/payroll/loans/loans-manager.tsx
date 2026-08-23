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
  INSTALLMENT_STATUS_LABELS,
  LOAN_STATUS_LABELS,
  LOAN_TYPE_LABELS,
  type EmployeeLoan,
  type LoanInstallment,
  type LoanInstallmentStatus,
  type LoanStatus,
} from "@/lib/types/loan";
import { loanSchema, type LoanInput } from "@/lib/validations/loan";
import type { VariantProps } from "class-variance-authority";

import type { LoanEmployee } from "./page";
import { cancelLoan, createLoan, markInstallmentPaidManually } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const LOAN_STATUS_BADGE_VARIANT: Record<LoanStatus, BadgeVariant> = {
  active: "warning",
  completed: "success",
  cancelled: "outline",
};

const INSTALLMENT_STATUS_BADGE_VARIANT: Record<LoanInstallmentStatus, BadgeVariant> = {
  pending: "outline",
  deducted: "success",
  paid_manually: "success",
  waived: "secondary",
};

export type LoanRow = EmployeeLoan & { employees: { full_name: string | null; email: string } | null };

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function LoansManager({
  employees,
  loans,
  installmentsByLoanId,
  currency,
}: {
  employees: LoanEmployee[];
  loans: LoanRow[];
  installmentsByLoanId: Record<string, LoanInstallment[]>;
  currency: string;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [viewingLoan, setViewingLoan] = useState<LoanRow | null>(null);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  function outstandingBalance(loan: LoanRow): number {
    const installments = installmentsByLoanId[loan.id] ?? [];
    return installments.filter((i) => i.status === "pending").reduce((sum, i) => sum + i.amount, 0);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)} disabled={employees.length === 0}>
          <Plus />
          New loan
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Principal</TableHead>
              <TableHead>Outstanding</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={HandCoins}
                    title="No loans or advances yet"
                    description="Issue a loan or salary advance to start tracking its repayment."
                  />
                </TableCell>
              </TableRow>
            ) : (
              loans.map((loan) => (
                <TableRow key={loan.id} className="cursor-pointer" onClick={() => setViewingLoan(loan)}>
                  <TableCell className="font-medium">
                    {loan.employees?.full_name ?? loan.employees?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{LOAN_TYPE_LABELS[loan.loan_type]}</TableCell>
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

      <LoanFormDialog key={formOpen ? "open" : "closed"} open={formOpen} onOpenChange={setFormOpen} employees={employees} />

      {viewingLoan && (
        <LoanDetailDialog
          loan={viewingLoan}
          installments={installmentsByLoanId[viewingLoan.id] ?? []}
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
  employees,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: LoanEmployee[];
}) {
  const [isPending, startTransition] = useTransition();

  const employeeItems = Object.fromEntries(employees.map((e) => [e.id, e.full_name ?? e.email]));

  const form = useForm({
    resolver: zodResolver(loanSchema),
    defaultValues: {
      employee_id: "",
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
              name="employee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select items={employeeItems} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose an employee" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.full_name ?? e.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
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

export function LoanDetailDialog({
  loan,
  installments,
  formatAmount,
  onOpenChange,
}: {
  loan: LoanRow;
  installments: LoanInstallment[];
  formatAmount: (n: number) => string;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  function handleMarkPaid(installmentId: string) {
    startTransition(async () => {
      const result = await markInstallmentPaidManually(installmentId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Installment marked paid");
    });
  }

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelLoan(loan.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Loan cancelled");
      setConfirmingCancel(false);
      onOpenChange(false);
    });
  }

  return (
    <>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{loan.employees?.full_name ?? loan.employees?.email}</DialogTitle>
          </DialogHeader>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Type</span>
              <span>{LOAN_TYPE_LABELS[loan.loan_type]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Principal</span>
              <span>{formatAmount(loan.principal_amount)}</span>
            </div>
            {loan.reason && (
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Reason</span>
                <span className="text-right">{loan.reason}</span>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Due date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {installments.map((installment) => (
                  <TableRow key={installment.id}>
                    <TableCell>{installment.installment_number}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(installment.due_date)}</TableCell>
                    <TableCell className="text-muted-foreground">{formatAmount(installment.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={INSTALLMENT_STATUS_BADGE_VARIANT[installment.status]}>
                        {INSTALLMENT_STATUS_LABELS[installment.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {installment.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleMarkPaid(installment.id)}
                        >
                          Mark paid
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DialogFooter>
            {loan.status === "active" && (
              <Button variant="destructive" disabled={isPending} onClick={() => setConfirmingCancel(true)}>
                Cancel loan
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmingCancel} onOpenChange={setConfirmingCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel loan</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This waives every remaining pending installment — they&apos;ll no longer be
            deducted from future payslips. This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingCancel(false)} disabled={isPending}>
              Back
            </Button>
            <Button variant="destructive" disabled={isPending} onClick={handleCancel}>
              {isPending ? "Cancelling..." : "Cancel loan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
