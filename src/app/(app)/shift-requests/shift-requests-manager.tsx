"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarClock, Users2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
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
import type { Employee } from "@/lib/types/employee";
import type { Shift } from "@/lib/types/shift";
import type { ShiftChangeRequestStatus } from "@/lib/types/shift-assignment";
import {
  submitShiftChangeRequestSchema,
  type SubmitShiftChangeRequestInput,
} from "@/lib/validations/shift-assignment";
import type { VariantProps } from "class-variance-authority";

import type { ShiftRequestRow } from "./page";
import { cancelShiftChangeRequest, submitShiftChangeRequest } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<ShiftChangeRequestStatus, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
  cancelled: "outline",
};

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ShiftRequestsManager({
  reports,
  shifts,
  requests,
}: {
  reports: Employee[];
  shifts: Shift[];
  requests: ShiftRequestRow[];
}) {
  const [requesting, setRequesting] = useState<Employee | null>(null);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.shiftRequests");
  const tc = useTranslations("common");
  const tsStatus = useTranslations("statusLabels.shiftChangeRequestStatus");

  function handleCancel(requestId: string) {
    startTransition(async () => {
      const result = await cancelShiftChangeRequest(requestId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("requestCancelled"));
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t("yourTeam")}</h2>
        <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tc("employee")}</TableHead>
                <TableHead className="w-48" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2}>
                    <EmptyState icon={Users2} title={t("noReportsTitle")} description={t("noReportsDescription")} />
                  </TableCell>
                </TableRow>
              ) : (
                reports.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">{employee.full_name ?? employee.email}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setRequesting(employee)}>
                        {t("requestShiftChange")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t("yourRequests")}</h2>
        <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tc("employee")}</TableHead>
                <TableHead>{t("currentShift")}</TableHead>
                <TableHead>{t("requestedShift")}</TableHead>
                <TableHead>{t("effectiveDate")}</TableHead>
                <TableHead>{tc("status")}</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <EmptyState icon={CalendarClock} title={t("noRequestsTitle")} description={t("noRequestsDescription")} />
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">
                      {request.employee?.full_name ?? request.employee?.email ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {request.current_shift?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {request.requested_shift?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(request.effective_date)}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[request.status]}>{tsStatus(request.status)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {request.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleCancel(request.id)}
                        >
                          {tc("cancel")}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {requesting && (
        <RequestDialog
          key={requesting.id}
          employee={requesting}
          shifts={shifts}
          onOpenChange={(open) => !open && setRequesting(null)}
        />
      )}
    </div>
  );
}

function RequestDialog({
  employee,
  shifts,
  onOpenChange,
}: {
  employee: Employee;
  shifts: Shift[];
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.shiftRequests");
  const tc = useTranslations("common");

  const shiftItems = Object.fromEntries(shifts.map((s) => [s.id, s.name]));

  const form = useForm({
    resolver: zodResolver(submitShiftChangeRequestSchema),
    defaultValues: {
      employee_id: employee.id,
      requested_shift_id: "",
      effective_date: todayStr(),
      reason: "",
    },
  });

  function onSubmit(values: SubmitShiftChangeRequestInput) {
    startTransition(async () => {
      const result = await submitShiftChangeRequest(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("requestSubmitted"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("requestShiftChangeFor", { name: employee.full_name ?? employee.email })}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="requested_shift_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("newShift")}</FormLabel>
                  <Select items={shiftItems} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("chooseShift")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {shifts.map((shift) => (
                        <SelectItem key={shift.id} value={shift.id}>
                          {shift.name}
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
              name="effective_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("effectiveDate")}</FormLabel>
                  <FormControl>
                    <Input type="date" min={todayStr()} {...field} />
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
                {isPending ? tc("submitting") : t("submitRequest")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
