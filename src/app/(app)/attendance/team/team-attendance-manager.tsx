"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft, ChevronRight, Pencil, Users, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { companyTimeOfDay } from "@/lib/company/timezone";
import {
  ATTENDANCE_STATUS_LABELS,
  computeWorkedMinutes,
  formatMinutes,
  type AttendanceRecord,
  type AttendanceStatus,
  type LiveAttendanceStatus,
} from "@/lib/types/attendance";
import type { Employee } from "@/lib/types/employee";
import {
  ATTENDANCE_STATUS_VALUES,
  attendanceEntrySchema,
  type AttendanceEntryInput,
} from "@/lib/validations/attendance";
import type { VariantProps } from "class-variance-authority";

import { upsertAttendanceEntry } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<AttendanceStatus, BadgeVariant> = {
  present: "success",
  work_from_home: "success",
  late: "warning",
  half_day: "warning",
  business_trip: "secondary",
  leave: "secondary",
  holiday: "outline",
  weekend: "outline",
  absent: "destructive",
};

const LIVE_STATUS_BADGE_VARIANT: Record<LiveAttendanceStatus, BadgeVariant> = {
  active: "success",
  on_break: "warning",
  checked_out: "secondary",
  not_checked_in: "outline",
};

const LIVE_STATUS_LABEL_KEY: Record<LiveAttendanceStatus, "liveStatusActive" | "liveStatusOnBreak" | "liveStatusCheckedOut" | "liveStatusNotCheckedIn"> = {
  active: "liveStatusActive",
  on_break: "liveStatusOnBreak",
  checked_out: "liveStatusCheckedOut",
  not_checked_in: "liveStatusNotCheckedIn",
};

function formatHours(minutes: number | undefined): string {
  return formatMinutes(minutes ?? 0);
}

export type AttendanceFilter = "absent" | "on_break" | null;

// Both of these render in the COMPANY's timezone, not the viewer's own
// browser/OS timezone -- an HR admin viewing from a different timezone
// than the company must see the same wall-clock time that was actually
// entered/stored, or a perfectly correct "14:00" check-in would silently
// render as some other hour depending on who's looking at it (found live
// via QA: a stored 14:00 UTC check-in rendered as 06:00 for a viewer on
// Pacific time, even though the underlying data was already correct).
function formatTime(iso: string | null, timezone: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone: timezone });
}

function toTimeInput(iso: string | null, timezone: string) {
  if (!iso) return "";
  return companyTimeOfDay(new Date(iso), timezone);
}

export function TeamAttendanceManager({
  date,
  employees,
  records,
  todayMinutesByEmployee,
  weekMinutesByEmployee,
  monthMinutesByEmployee,
  liveStatusByEmployee,
  shiftNameByEmployee,
  canEdit,
  canRequestShiftChange,
  pendingShiftRequestCount,
  activeFilter,
  companyTimezone,
}: {
  date: string;
  employees: Employee[];
  records: AttendanceRecord[];
  todayMinutesByEmployee: Record<string, number>;
  weekMinutesByEmployee: Record<string, number>;
  monthMinutesByEmployee: Record<string, number>;
  liveStatusByEmployee: Record<string, LiveAttendanceStatus>;
  shiftNameByEmployee: Record<string, string | null>;
  canEdit: boolean;
  canRequestShiftChange: boolean;
  pendingShiftRequestCount: number;
  activeFilter: AttendanceFilter;
  companyTimezone: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Employee | null>(null);
  const t = useTranslations("modules.attendance");
  const ts = useTranslations("statusLabels.attendance");

  const recordByEmployee = new Map(records.map((r) => [r.employee_id, r]));

  function goToDate(newDate: string) {
    const params = new URLSearchParams({ date: newDate });
    if (activeFilter) params.set("filter", activeFilter);
    router.push(`/attendance/team?${params.toString()}`);
  }

  function shiftDate(days: number) {
    const d = new Date(`${date}T00:00:00`);
    d.setDate(d.getDate() + days);
    goToDate(d.toISOString().slice(0, 10));
  }

  return (
    <div className="space-y-4">
      {activeFilter && (
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
          <span>
            {activeFilter === "absent" ? t("filterShowingAbsent") : t("filterShowingOnBreak")}
          </span>
          <Link
            href={`/attendance/team?date=${date}`}
            className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            {t("filterClear")}
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => shiftDate(-1)}
          >
            <ChevronLeft />
          </Button>
          <Input
            type="date"
            value={date}
            onChange={(e) => e.target.value && goToDate(e.target.value)}
            className="w-40"
          />
          <Button variant="outline" size="icon-sm" onClick={() => shiftDate(1)}>
            <ChevronRight />
          </Button>
        </div>
        {canRequestShiftChange && (
          <div className="flex items-center gap-2">
            {pendingShiftRequestCount > 0 && (
              <Link
                href="/shift-requests"
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
              >
                <Badge variant="warning">{pendingShiftRequestCount}</Badge>
                {t("pendingShiftRequests")}
              </Link>
            )}
            <Button variant="outline" size="sm" render={<Link href="/shift-requests" />}>
              {t("requestShiftChange")}
            </Button>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employee")}</TableHead>
              <TableHead>{t("shift")}</TableHead>
              <TableHead>{t("liveStatus")}</TableHead>
              <TableHead>{t("checkIn")}</TableHead>
              <TableHead>{t("checkOut")}</TableHead>
              <TableHead>{t("worked")}</TableHead>
              <TableHead>{t("hoursToday")}</TableHead>
              <TableHead>{t("hoursThisWeek")}</TableHead>
              <TableHead>{t("hoursThisMonth")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              {canEdit && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {employees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEdit ? 11 : 10}>
                  <EmptyState
                    icon={Users}
                    title={t("noOneToShow")}
                    description={t("noOneToShowDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              employees.map((employee) => {
              const record = recordByEmployee.get(employee.id);
              const liveStatus = liveStatusByEmployee[employee.id] ?? "not_checked_in";
              return (
                <TableRow key={employee.id}>
                  <TableCell className="font-medium">
                    {employee.full_name ?? employee.email}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {shiftNameByEmployee[employee.id] ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={LIVE_STATUS_BADGE_VARIANT[liveStatus]}>
                      {t(LIVE_STATUS_LABEL_KEY[liveStatus])}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatTime(record?.check_in ?? null, companyTimezone)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatTime(record?.check_out ?? null, companyTimezone)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {record ? formatMinutes(computeWorkedMinutes(record)) : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatHours(todayMinutesByEmployee[employee.id])}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatHours(weekMinutesByEmployee[employee.id])}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatHours(monthMinutesByEmployee[employee.id])}
                  </TableCell>
                  <TableCell>
                    {record ? (
                      <Badge variant={STATUS_BADGE_VARIANT[record.status]}>
                        {ts(record.status)}
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {t("noRecord")}
                      </span>
                    )}
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditing(employee)}
                      >
                        <Pencil />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {canEdit && editing && (
        <EntryDialog
          key={editing.id}
          employee={editing}
          date={date}
          record={recordByEmployee.get(editing.id) ?? null}
          companyTimezone={companyTimezone}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
    </div>
  );
}

function EntryDialog({
  employee,
  date,
  record,
  companyTimezone,
  onOpenChange,
}: {
  employee: Employee;
  date: string;
  record: AttendanceRecord | null;
  companyTimezone: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.attendance");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.attendance");

  const form = useForm({
    resolver: zodResolver(attendanceEntrySchema),
    defaultValues: {
      employee_id: employee.id,
      date,
      check_in: toTimeInput(record?.check_in ?? null, companyTimezone),
      check_out: toTimeInput(record?.check_out ?? null, companyTimezone),
      break_start: toTimeInput(record?.break_start ?? null, companyTimezone),
      break_end: toTimeInput(record?.break_end ?? null, companyTimezone),
      status: record?.status ?? "present",
      notes: record?.notes ?? "",
    },
  });

  function onSubmit(values: AttendanceEntryInput) {
    startTransition(async () => {
      const result = await upsertAttendanceEntry(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("attendanceUpdated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {employee.full_name ?? employee.email} — {date}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("status")}</FormLabel>
                  <Select
                    items={ATTENDANCE_STATUS_LABELS}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ATTENDANCE_STATUS_VALUES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {ts(status)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="check_in"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("checkIn")}</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="check_out"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("checkOut")}</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="break_start"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("breakStart")}</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="break_end"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("breakEnd")}</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("notes")}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : tc("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
