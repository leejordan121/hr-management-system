"use client";

import { AlertTriangle, Banknote, CheckCircle2, ListTree, OctagonAlert, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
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

function getMonthNames(locale: string): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { month: "long" });
  return Array.from({ length: 12 }, (_, month) => formatter.format(new Date(2000, month, 1)));
}

// Mirrors pay-runs-manager.tsx's own formatPeriod -- "Month Year" only
// when the stored dates are actually a full calendar month, otherwise the
// real date range, since a custom payroll cutoff day can make "September"
// mean Aug 8 - Sep 7.
function formatPeriod(periodStart: string, periodEnd: string, monthNames: string[]): string {
  const start = new Date(`${periodStart}T00:00:00`);
  const end = new Date(`${periodEnd}T00:00:00`);
  const isCalendarMonth =
    start.getDate() === 1 &&
    end.getMonth() === start.getMonth() &&
    end.getFullYear() === start.getFullYear() &&
    end.getDate() === new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();

  if (isCalendarMonth) {
    return `${monthNames[start.getMonth()]} ${start.getFullYear()}`;
  }

  const formatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  return `${formatter.format(start)} – ${formatter.format(end)}, ${end.getFullYear()}`;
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
  const t = useTranslations("modules.payroll.payRuns");
  const tSalary = useTranslations("modules.payroll.salaryStructures");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.payRun");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [viewingPayslip, setViewingPayslip] = useState<PayslipRow | null>(null);
  const [confirmingFinalize, setConfirmingFinalize] = useState(false);
  const [confirmingPaid, setConfirmingPaid] = useState(false);
  // finalize/markPaid used to always close their confirm dialog regardless
  // of outcome, relying on a toast alone to surface a failure -- easy to
  // miss, since the dialog closing right as the toast appears makes it
  // look like nothing happened at all. Now the dialog stays open and shows
  // the error inline on failure, only closing on actual success.
  const [finalizeError, setFinalizeError] = useState<string | null>(null);
  const [markPaidError, setMarkPaidError] = useState<string | null>(null);
  const [recomputeError, setRecomputeError] = useState<string | null>(null);

  const monthNames = useMemo(() => getMonthNames(locale), [locale]);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  const totalNetPay = payslips.reduce((sum, p) => sum + p.net_pay, 0);
  const negativeNetPayCount = payslips.filter((p) => p.net_pay < 0).length;

  function handleRecompute() {
    setRecomputeError(null);
    startTransition(async () => {
      const result = await recomputePayRun(payRun.id);
      if ("error" in result) {
        toast.error(result.error);
        setRecomputeError(result.error);
        return;
      }
      if (result.skipped.length > 0) {
        toast.warning(
          t("recomputedSkipped", { generated: result.generated, skipped: result.skipped.length }),
        );
      } else {
        toast.success(t("recomputedSuccess", { count: result.generated }));
      }
    });
  }

  function handleFinalize() {
    setFinalizeError(null);
    startTransition(async () => {
      const result = await finalizePayRun(payRun.id);
      if ("error" in result) {
        toast.error(result.error);
        setFinalizeError(result.error);
        return;
      }
      toast.success(t("finalized"));
      setConfirmingFinalize(false);
    });
  }

  function handleMarkPaid() {
    setMarkPaidError(null);
    startTransition(async () => {
      const result = await markPayRunPaid(payRun.id);
      if ("error" in result) {
        toast.error(result.error);
        setMarkPaidError(result.error);
        return;
      }
      toast.success(t("markedPaid"));
      setConfirmingPaid(false);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold">{formatPeriod(payRun.period_start, payRun.period_end, monthNames)}</h1>
          <Badge variant={STATUS_BADGE_VARIANT[payRun.status]}>
            {tStatus(payRun.status)}
          </Badge>
        </div>
        <div className="flex gap-2">
          {payRun.status === "draft" && (
            <>
              <Button variant="outline" disabled={isPending} onClick={handleRecompute}>
                <RefreshCw />
                {t("recompute")}
              </Button>
              <Button disabled={isPending || payslips.length === 0} onClick={() => setConfirmingFinalize(true)}>
                <CheckCircle2 />
                {t("finalize")}
              </Button>
            </>
          )}
          {payRun.status === "finalized" && (
            <Button disabled={isPending} onClick={() => setConfirmingPaid(true)}>
              <Banknote />
              {t("markAsPaid")}
            </Button>
          )}
        </div>
      </div>

      {recomputeError && (
        <Alert variant="destructive">
          <OctagonAlert />
          <AlertDescription>{recomputeError}</AlertDescription>
        </Alert>
      )}

      {negativeNetPayCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" />
          {t("negativeNetPayWarning", { count: negativeNetPayCount })}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employee")}</TableHead>
              <TableHead>{t("basic")}</TableHead>
              <TableHead>{t("gross")}</TableHead>
              <TableHead>{t("deductions")}</TableHead>
              <TableHead>{t("netPay")}</TableHead>
              <TableHead>{t("paidWorkingDays")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payslips.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={Banknote}
                    title={t("noPayslipsTitle")}
                    description={t("noPayslipsDescription")}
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
                      <span className="text-warning"> ({payslip.unpaid_leave_days} {t("unpaid")})</span>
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
          {t("totalNetPaySummary", {
            amount: formatAmount(totalNetPay),
            count: payslips.length,
          })}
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
                <span className="text-muted-foreground">{tSalary("basicSalary")}</span>
                <span>{formatAmount(viewingPayslip.basic_salary)}</span>
              </div>
              {(itemsByPayslipId[viewingPayslip.id] ?? []).map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span className="text-muted-foreground">
                    {item.component_name}
                    {item.component_type === "deduction" ? ` (${t("deduction")})` : ""}
                  </span>
                  <span>
                    {item.component_type === "deduction" ? "−" : "+"}
                    {formatAmount(item.amount)}
                  </span>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t pt-2 font-medium">
                <span>{t("netPay")}</span>
                <span>{formatAmount(viewingPayslip.net_pay)}</span>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <Dialog
        open={confirmingFinalize}
        onOpenChange={(next) => {
          if (next) setFinalizeError(null);
          setConfirmingFinalize(next);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("finalizePayRun")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("finalizeConfirm")}</p>
          {finalizeError && (
            <Alert variant="destructive">
              <OctagonAlert />
              <AlertDescription>{finalizeError}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingFinalize(false)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button onClick={handleFinalize} disabled={isPending}>
              {isPending ? t("finalizing") : t("finalize")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmingPaid}
        onOpenChange={(next) => {
          if (next) setMarkPaidError(null);
          setConfirmingPaid(next);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("markPayRunPaid")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("markPaidConfirm", { count: payslips.length })}
          </p>
          {markPaidError && (
            <Alert variant="destructive">
              <OctagonAlert />
              <AlertDescription>{markPaidError}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingPaid(false)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button onClick={handleMarkPaid} disabled={isPending}>
              {isPending ? tc("saving") : t("markAsPaid")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
