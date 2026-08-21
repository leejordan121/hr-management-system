"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Banknote, Plus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { PAY_RUN_STATUS_LABELS, type PayRun, type PayRunStatus } from "@/lib/types/payroll";
import { payRunPeriodSchema, type PayRunPeriodInput } from "@/lib/validations/payroll";
import type { VariantProps } from "class-variance-authority";

import { createPayRun } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<PayRunStatus, BadgeVariant> = {
  draft: "outline",
  finalized: "warning",
  paid: "success",
};

const MONTH_LABELS: Record<number, string> = {
  1: "January",
  2: "February",
  3: "March",
  4: "April",
  5: "May",
  6: "June",
  7: "July",
  8: "August",
  9: "September",
  10: "October",
  11: "November",
  12: "December",
};

function formatPeriod(periodStart: string): string {
  const date = new Date(`${periodStart}T00:00:00`);
  return `${MONTH_LABELS[date.getMonth() + 1]} ${date.getFullYear()}`;
}

export function PayRunsManager({
  payRuns,
  summaryByRunId,
  currency,
}: {
  payRuns: PayRun[];
  summaryByRunId: Record<string, { count: number; totalNetPay: number }>;
  currency: string;
}) {
  const [formOpen, setFormOpen] = useState(false);

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)}>
          <Plus />
          New pay run
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Employees paid</TableHead>
              <TableHead>Total net pay</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payRuns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={Banknote}
                    title="No pay runs yet"
                    description="Set up salary structures for your employees, then run payroll for a period."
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
                        {formatPeriod(run.period_start)}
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
                          {PAY_RUN_STATUS_LABELS[run.status]}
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

      <NewPayRunDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}

function NewPayRunDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const now = new Date();

  const form = useForm({
    resolver: zodResolver(payRunPeriodSchema),
    defaultValues: { month: now.getMonth() + 1, year: now.getFullYear() },
  });

  function onSubmit(values: PayRunPeriodInput) {
    startTransition(async () => {
      const result = await createPayRun(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      if (result.skipped.length > 0) {
        toast.warning(
          `Pay run created — ${result.generated} paid, ${result.skipped.length} skipped (no salary structure or no working days).`,
        );
      } else {
        toast.success(`Pay run created for ${result.generated} employees`);
      }
      onOpenChange(false);
      router.push(`/payroll/runs/${result.payRunId}`);
    });
  }

  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New pay run</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="month"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Month</FormLabel>
                    <Select
                      items={MONTH_LABELS}
                      value={String(field.value)}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(MONTH_LABELS).map(([value, label]) => (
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
                    <FormLabel>Year</FormLabel>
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
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Running payroll..." : "Run payroll"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
