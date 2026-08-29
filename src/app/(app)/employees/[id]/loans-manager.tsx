"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HandCoins, Plus } from "lucide-react";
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
import type { EmployeeLoan, LoanInstallment, LoanStatus, LoanType } from "@/lib/types/loan";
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
  const t = useTranslations("modules.payroll.loans");
  const tDirT = useTranslations("modules.employeeDirectory.loans");
  const tc = useTranslations("common");
  const tLoanType = useTranslations("statusLabels.loanType");
  const tLoanStatus = useTranslations("statusLabels.loanStatus");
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
          {t("newLoan")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("type")}</TableHead>
              <TableHead>{t("principal")}</TableHead>
              <TableHead>{t("outstanding")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={HandCoins}
                    title={t("noLoansTitle")}
                    description={tDirT("noLoansDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              loans.map((loan) => (
                <TableRow key={loan.id} className="cursor-pointer" onClick={() => setViewingLoan(loan)}>
                  <TableCell className="font-medium">{tLoanType(loan.loan_type)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatAmount(loan.principal_amount)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatAmount(outstandingBalance(loan))}</TableCell>
                  <TableCell>
                    <Badge variant={LOAN_STATUS_BADGE_VARIANT[loan.status]}>
                      {tLoanStatus(loan.status)}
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
  const t = useTranslations("modules.payroll.loans");
  const tLoanType = useTranslations("statusLabels.loanType");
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
      toast.success(t("loanCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("newLoan")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="loan_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("type")}</FormLabel>
                  <Select
                    items={{ loan: tLoanType("loan" satisfies LoanType), advance: tLoanType("advance" satisfies LoanType) }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="loan">{tLoanType("loan" satisfies LoanType)}</SelectItem>
                      <SelectItem value="advance">{tLoanType("advance" satisfies LoanType)}</SelectItem>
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
                    <FormLabel>{t("principalAmount")}</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" step="0.01" value={field.value as number} />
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
                    <FormLabel>{t("installments")}</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" value={field.value as number} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {previewAmount !== null && (
              <p className="text-sm text-muted-foreground">
                {t("previewLine", {
                  amount: previewAmount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                  count,
                })}
              </p>
            )}
            <FormField
              control={form.control}
              name="start_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("firstInstallmentDueDate")}</FormLabel>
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
                  <FormLabel>{t("reasonOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? t("creating") : t("createLoan")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
