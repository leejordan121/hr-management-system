"use client";

import { Banknote, ListTree } from "lucide-react";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PAY_RUN_STATUS_LABELS,
  type PayRunStatus,
  type PayslipItem,
} from "@/lib/types/payroll";
import type { VariantProps } from "class-variance-authority";

import type { PayslipRow } from "./page";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<PayRunStatus, BadgeVariant> = {
  draft: "outline",
  finalized: "warning",
  paid: "success",
};

const MONTH_LABELS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatPeriod(periodStart: string): string {
  const date = new Date(`${periodStart}T00:00:00`);
  return `${MONTH_LABELS[date.getMonth()]} ${date.getFullYear()}`;
}

export function MyPayslipsManager({
  payslips,
  itemsByPayslipId,
  currency,
}: {
  payslips: PayslipRow[];
  itemsByPayslipId: Record<string, PayslipItem[]>;
  currency: string;
}) {
  const [viewingPayslip, setViewingPayslip] = useState<PayslipRow | null>(null);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Deductions</TableHead>
              <TableHead>Net pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payslips.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Banknote}
                    title="No payslips yet"
                    description="Your payslips will show up here once HR finalizes a pay run that includes you."
                  />
                </TableCell>
              </TableRow>
            ) : (
              payslips.map((payslip) => (
                <TableRow key={payslip.id}>
                  <TableCell className="font-medium">
                    {payslip.pay_runs ? formatPeriod(payslip.pay_runs.period_start) : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatAmount(payslip.gross_earnings)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatAmount(payslip.total_deductions)}
                  </TableCell>
                  <TableCell
                    className={
                      payslip.net_pay < 0 ? "font-medium text-destructive" : "font-medium"
                    }
                  >
                    {formatAmount(payslip.net_pay)}
                  </TableCell>
                  <TableCell>
                    {payslip.pay_runs && (
                      <Badge variant={STATUS_BADGE_VARIANT[payslip.pay_runs.status as PayRunStatus]}>
                        {PAY_RUN_STATUS_LABELS[payslip.pay_runs.status as PayRunStatus]}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setViewingPayslip(payslip)}
                    >
                      <ListTree />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {viewingPayslip && (
        <Dialog open onOpenChange={(open) => !open && setViewingPayslip(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {viewingPayslip.pay_runs ? formatPeriod(viewingPayslip.pay_runs.period_start) : "Payslip"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Basic salary</span>
                <span>{formatAmount(viewingPayslip.basic_salary)}</span>
              </div>
              {(itemsByPayslipId[viewingPayslip.id] ?? []).map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span className="text-muted-foreground">
                    {item.component_name}
                    {item.component_type === "deduction" ? " (deduction)" : ""}
                  </span>
                  <span>
                    {item.component_type === "deduction" ? "−" : "+"}
                    {formatAmount(item.amount)}
                  </span>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t pt-2 font-medium">
                <span>Net pay</span>
                <span>{formatAmount(viewingPayslip.net_pay)}</span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>Paid / working days</span>
                <span>
                  {viewingPayslip.paid_days} / {viewingPayslip.working_days}
                  {viewingPayslip.unpaid_leave_days > 0 &&
                    ` (${viewingPayslip.unpaid_leave_days} unpaid)`}
                </span>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
