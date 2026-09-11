"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Banknote, OctagonAlert, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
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
import { resolvePayPeriodBounds } from "@/lib/payroll/calculate";
import type { PayRun, PayRunStatus } from "@/lib/types/payroll";
import { payRunPeriodSchema, type PayRunPeriodInput } from "@/lib/validations/payroll";
import type { VariantProps } from "class-variance-authority";

import { createPayRun } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<PayRunStatus, BadgeVariant> = {
  draft: "outline",
  finalized: "warning",
  paid: "success",
};

function getMonthLabels(locale: string): Record<number, string> {
  const formatter = new Intl.DateTimeFormat(locale, { month: "long" });
  const labels: Record<number, string> = {};
  for (let month = 0; month < 12; month++) {
    labels[month + 1] = formatter.format(new Date(2000, month, 1));
  }
  return labels;
}

// Shows the friendly "Month Year" form only when the run's stored dates
// actually are a plain calendar month -- otherwise (a custom payroll
// cutoff day was in effect when this run was created) shows the real date
// range, since calling a Aug-8-to-Sep-7 run "September" would be
// misleading. Always reads the run's own stored dates, not today's cutoff
// setting, so a run's label never changes retroactively if the setting is
// changed later.
function formatPeriod(periodStart: string, periodEnd: string, monthLabels: Record<number, string>): string {
  const start = new Date(`${periodStart}T00:00:00`);
  const end = new Date(`${periodEnd}T00:00:00`);
  const isCalendarMonth =
    start.getDate() === 1 &&
    end.getMonth() === start.getMonth() &&
    end.getFullYear() === start.getFullYear() &&
    end.getDate() === new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();

  if (isCalendarMonth) {
    return `${monthLabels[start.getMonth() + 1]} ${start.getFullYear()}`;
  }

  const formatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  return `${formatter.format(start)} – ${formatter.format(end)}, ${end.getFullYear()}`;
}

export function PayRunsManager({
  payRuns,
  summaryByRunId,
  currency,
  payrollCutoffDay,
}: {
  payRuns: PayRun[];
  summaryByRunId: Record<string, { count: number; totalNetPay: number }>;
  currency: string;
  payrollCutoffDay: number | null;
}) {
  const t = useTranslations("modules.payroll.payRuns");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.payRun");
  const locale = useLocale();
  const [formOpen, setFormOpen] = useState(false);

  const monthLabels = useMemo(() => getMonthLabels(locale), [locale]);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)}>
          <Plus />
          {t("newPayRun")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("period")}</TableHead>
              <TableHead>{t("employeesPaid")}</TableHead>
              <TableHead>{t("totalNetPay")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payRuns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={Banknote}
                    title={t("noRunsTitle")}
                    description={t("noRunsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              payRuns.map((run) => {
                const summary = summaryByRunId[run.id] ?? { count: 0, totalNetPay: 0 };
                return (
                  <TableRow key={run.id} className="cursor-pointer">
                    <TableCell className="font-medium">
                      <Link href={`/payroll/runs/${run.id}`} className="block">
                        {formatPeriod(run.period_start, run.period_end, monthLabels)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <Link href={`/payroll/runs/${run.id}`} className="block">
                        {summary.count}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <Link href={`/payroll/runs/${run.id}`} className="block">
                        {formatAmount(summary.totalNetPay)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/payroll/runs/${run.id}`} className="block">
                        <Badge variant={STATUS_BADGE_VARIANT[run.status]}>
                          {tStatus(run.status)}
                        </Badge>
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <NewPayRunDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        monthLabels={monthLabels}
        payrollCutoffDay={payrollCutoffDay}
      />
    </div>
  );
}

function NewPayRunDialog({
  open,
  onOpenChange,
  monthLabels,
  payrollCutoffDay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monthLabels: Record<number, string>;
  payrollCutoffDay: number | null;
}) {
  const t = useTranslations("modules.payroll.payRuns");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // A toast alone is easy to miss for an error worth actually reading (e.g.
  // "a pay run for this period already exists") -- it can auto-dismiss
  // before anyone notices it fired at all, which reads as a silent failure
  // even though the request was correctly rejected. Keep the toast (it's
  // still useful as an immediate cue) but also surface the same message as
  // a persistent inline alert, matching the login/signup forms' pattern.
  const [error, setError] = useState<string | null>(null);
  const now = new Date();

  const form = useForm({
    resolver: zodResolver(payRunPeriodSchema),
    defaultValues: { month: now.getMonth() + 1, year: now.getFullYear() },
  });

  const selectedMonth = Number(form.watch("month"));
  const selectedYear = Number(form.watch("year"));
  const preview =
    selectedMonth > 0 && selectedYear > 0
      ? resolvePayPeriodBounds(selectedYear, selectedMonth, payrollCutoffDay)
      : null;
  const previewFormatter = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  function onSubmit(values: PayRunPeriodInput) {
    setError(null);
    startTransition(async () => {
      const result = await createPayRun(values);
      if ("error" in result) {
        toast.error(result.error);
        setError(result.error);
        return;
      }
      if (result.skipped.length > 0) {
        toast.warning(
          t("createdSkipped", { generated: result.generated, skipped: result.skipped.length }),
        );
      } else {
        toast.success(t("createdSuccess", { count: result.generated }));
      }
      onOpenChange(false);
      router.push(`/payroll/runs/${result.payRunId}`);
    });
  }

  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("newPayRun")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="month"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("month")}</FormLabel>
                    <Select
                      items={monthLabels}
                      value={String(field.value)}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(monthLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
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
                name="year"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("year")}</FormLabel>
                    <Select
                      items={Object.fromEntries(years.map((y) => [y, String(y)]))}
                      value={String(field.value)}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {years.map((y) => (
                          <SelectItem key={y} value={String(y)}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {payrollCutoffDay != null && preview && (
              <p className="text-sm text-muted-foreground">
                {t("periodPreview")}{" "}
                <span className="font-medium text-foreground">
                  {previewFormatter.format(new Date(`${preview.start}T00:00:00`))} –{" "}
                  {previewFormatter.format(new Date(`${preview.end}T00:00:00`))}
                </span>
              </p>
            )}

            {error && (
              <Alert variant="destructive">
                <OctagonAlert />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? t("runningPayroll") : t("runPayroll")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
