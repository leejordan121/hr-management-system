"use client";

import { Banknote, ListTree } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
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

function formatPeriod(periodStart: string, locale: string): string {
  const date = new Date(`${periodStart}T00:00:00`);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(date);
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
  const t = useTranslations("modules.payslips");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.payRun");
  const locale = useLocale();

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
              <TableHead>{t("period")}</TableHead>
              <TableHead>{t("gross")}</TableHead>
              <TableHead>{t("deductions")}</TableHead>
              <TableHead>{t("netPay")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payslips.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Banknote}
                    title={t("noPayslips")}
                    description={t("noPayslipsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              payslips.map((payslip) => (
                <TableRow key={payslip.id}>
                  <TableCell className="font-medium">
                    {payslip.pay_runs ? formatPeriod(payslip.pay_runs.period_start, locale) : "—"}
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
                        {ts(payslip.pay_runs.status)}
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
                {viewingPayslip.pay_runs ? formatPeriod(viewingPayslip.pay_runs.period_start, locale) : t("payslip")}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("basicSalary")}</span>
                <span>{formatAmount(viewingPayslip.basic_salary)}</span>
              </div>
              {(itemsByPayslipId[viewingPayslip.id] ?? []).map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span className="text-muted-foreground">
                    {item.component_type === "deduction"
                      ? t("deductionLabel", { name: item.component_name })
                      : item.component_name}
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
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>{t("paidWorkingDays")}</span>
                <span>
                  {viewingPayslip.paid_days} / {viewingPayslip.working_days}
                  {viewingPayslip.unpaid_leave_days > 0 &&
                    ` ${t("unpaidDays", { count: viewingPayslip.unpaid_leave_days })}`}
                </span>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
