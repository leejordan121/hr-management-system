"use client";

import { AlertTriangle, Banknote, CheckCircle2, ListTree, RefreshCw } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PAY_RUN_STATUS_LABELS,
  type PayRun,
  type PayRunStatus,
  type Payslip,
  type PayslipItem,
} from "@/lib/types/payroll";
import type { VariantProps } from "class-variance-authority";

import { finalizePayRun, markPayRunPaid, recomputePayRun } from "./actions";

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

type PayslipRow = Payslip & { profiles: { full_name: string | null; email: string } | null };

export function PayRunDetail({
  payRun,
  payslips,
  itemsByPayslipId,
  currency,
}: {
  payRun: PayRun;
  payslips: PayslipRow[];
  itemsByPayslipId: Record<string, PayslipItem[]>;
  currency: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [viewingPayslip, setViewingPayslip] = useState<PayslipRow | null>(null);
  const [confirmingFinalize, setConfirmingFinalize] = useState(false);
  const [confirmingPaid, setConfirmingPaid] = useState(false);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  const totalNetPay = payslips.reduce((sum, p) => sum + p.net_pay, 0);
  const negativeNetPayCount = payslips.filter((p) => p.net_pay < 0).length;

  function handleRecompute() {
    startTransition(async () => {
      const result = await recomputePayRun(payRun.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      if (result.skipped.length > 0) {
        toast.warning(
          `Recomputed — ${result.generated} paid, ${result.skipped.length} skipped.`,
        );
      } else {
        toast.success(`Recomputed for ${result.generated} employees`);
      }
    });
  }

  function handleFinalize() {
    startTransition(async () => {
      const result = await finalizePayRun(payRun.id);
      if ("error" in result) toast.error(result.error);
      else toast.success("Pay run finalized");
      setConfirmingFinalize(false);
    });
  }

  function handleMarkPaid() {
    startTransition(async () => {
      const result = await markPayRunPaid(payRun.id);
      if ("error" in result) toast.error(result.error);
      else toast.success("Pay run marked as paid");
      setConfirmingPaid(false);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold">{formatPeriod(payRun.period_start)}</h1>
          <Badge variant={STATUS_BADGE_VARIANT[payRun.status]}>
            {PAY_RUN_STATUS_LABELS[payRun.status]}
          </Badge>
        </div>
        <div className="flex gap-2">
          {payRun.status === "draft" && (
            <>
              <Button variant="outline" disabled={isPending} onClick={handleRecompute}>
                <RefreshCw />
                Recompute
              </Button>
              <Button disabled={isPending || payslips.length === 0} onClick={() => setConfirmingFinalize(true)}>
                <CheckCircle2 />
                Finalize
              </Button>
            </>
          )}
          {payRun.status === "finalized" && (
            <Button disabled={isPending} onClick={() => setConfirmingPaid(true)}>
              <Banknote />
              Mark as paid
            </Button>
          )}
        </div>
      </div>

      {negativeNetPayCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" />
          {negativeNetPayCount} payslip{negativeNetPayCount === 1 ? "" : "s"} came out to a negative
          net pay — fixed deductions exceeded what was earned this period. Review before finalizing.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Basic</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Deductions</TableHead>
              <TableHead>Net pay</TableHead>
              <TableHead>Paid / working days</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payslips.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={Banknote}
                    title="No payslips in this pay run"
                    description="Every eligible employee was skipped — check that salary structures are set up."
                  />
                </TableCell>
              </TableRow>
            ) : (
              payslips.map((payslip) => (
                <TableRow key={payslip.id}>
                  <TableCell className="font-medium">
                    {payslip.profiles?.full_name ?? payslip.profiles?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatAmount(payslip.basic_salary)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatAmount(payslip.gross_earnings)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatAmount(payslip.total_deductions)}
                  </TableCell>
                  <TableCell className={payslip.net_pay < 0 ? "font-medium text-destructive" : "font-medium"}>
                    {formatAmount(payslip.net_pay)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {payslip.paid_days} / {payslip.working_days}
                    {payslip.unpaid_leave_days > 0 && (
                      <span className="text-warning"> ({payslip.unpaid_leave_days} unpaid)</span>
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

      {payslips.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Total net pay: <span className="font-medium text-foreground">{formatAmount(totalNetPay)}</span>{" "}
          across {payslips.length} employee{payslips.length === 1 ? "" : "s"}
        </p>
      )}

      {viewingPayslip && (
        <Dialog open onOpenChange={(open) => !open && setViewingPayslip(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {viewingPayslip.profiles?.full_name ?? viewingPayslip.profiles?.email}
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
            </div>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={confirmingFinalize} onOpenChange={setConfirmingFinalize}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finalize pay run</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Finalizing locks the period and every payslip&apos;s numbers — you
            won&apos;t be able to recompute after this. Continue?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingFinalize(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleFinalize} disabled={isPending}>
              {isPending ? "Finalizing..." : "Finalize"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmingPaid} onOpenChange={setConfirmingPaid}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark pay run as paid</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Confirms that all {payslips.length} payslips in this run have
            actually been paid out. Continue?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingPaid(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleMarkPaid} disabled={isPending}>
              {isPending ? "Saving..." : "Mark as paid"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
