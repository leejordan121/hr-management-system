"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarOff, Download, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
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
import { resolveHolidayDatesInRange } from "@/lib/holidays/resolve-holidays";
import { countBusinessDays } from "@/lib/leave/business-days";
import type { Holiday } from "@/lib/types/holiday";
import {
  type LeaveBalance,
  type LeaveRequest,
  type LeaveRequestStatus,
  type LeaveType,
} from "@/lib/types/leave";
import { leaveRequestSchema, type LeaveRequestInput } from "@/lib/validations/leave";
import type { VariantProps } from "class-variance-authority";

import { cancelLeaveRequest, getLeaveAttachmentUrl, submitLeaveRequest } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<LeaveRequestStatus, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
  cancelled: "outline",
};

type LeaveRequestRow = LeaveRequest & { leave_types: { name: string } | null };
type LeaveBalanceRow = LeaveBalance & { leave_types: { name: string } | null };
type HolidayScope = Pick<Holiday, "date" | "is_recurring" | "branch_id" | "department_id">;
type EmployeeScope = { branch_id: string | null; department_id: string | null };

export function MyLeaveManager({
  leaveTypes,
  balances,
  requests,
  currentYear,
  holidays,
  employeeScope,
}: {
  leaveTypes: LeaveType[];
  balances: LeaveBalanceRow[];
  requests: LeaveRequestRow[];
  currentYear: number;
  holidays: HolidayScope[];
  employeeScope: EmployeeScope;
}) {
  const [requestOpen, setRequestOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.leave");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.leave");

  const usageByType = useMemo(() => {
    const map = new Map<string, { used: number; pending: number }>();
    for (const request of requests) {
      if (new Date(`${request.start_date}T00:00:00`).getFullYear() !== currentYear) continue;
      if (request.status !== "approved" && request.status !== "pending") continue;
      const entry = map.get(request.leave_type_id) ?? { used: 0, pending: 0 };
      if (request.status === "approved") entry.used += request.days_count;
      if (request.status === "pending") entry.pending += request.days_count;
      map.set(request.leave_type_id, entry);
    }
    return map;
  }, [requests, currentYear]);

  async function handleViewAttachment(requestId: string) {
    const result = await getLeaveAttachmentUrl(requestId);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">
          {t("yearLeaveBalance", { year: currentYear })}
        </h2>
        <Button onClick={() => setRequestOpen(true)}>
          <Plus />
          {t("requestLeave")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("leaveType")}</TableHead>
              <TableHead>{t("allocated")}</TableHead>
              <TableHead>{t("used")}</TableHead>
              <TableHead>{t("pending")}</TableHead>
              <TableHead>{t("remaining")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {balances.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={CalendarOff}
                    title={t("noLeaveAllocated")}
                    description={t("noLeaveAllocatedDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              balances.map((balance) => {
                const usage = usageByType.get(balance.leave_type_id) ?? {
                  used: 0,
                  pending: 0,
                };
                const remaining =
                  balance.allocated_days - usage.used - usage.pending;
                return (
                  <TableRow key={balance.id}>
                    <TableCell className="font-medium">
                      {balance.leave_types?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {balance.allocated_days}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {usage.used}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {usage.pending}
                    </TableCell>
                    <TableCell className="font-medium">{remaining}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          {t("myRequests")}
        </h2>
        <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("leaveType")}</TableHead>
                <TableHead>{t("dates")}</TableHead>
                <TableHead>{t("days")}</TableHead>
                <TableHead>{tc("status")}</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    {t("noRequestsYet")}
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">
                      {request.leave_types?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(`${request.start_date}T00:00:00`).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                      {" – "}
                      {new Date(`${request.end_date}T00:00:00`).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {request.days_count}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[request.status]}>
                        {ts(request.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {request.attachment_path && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleViewAttachment(request.id)}
                          >
                            <Download />
                          </Button>
                        )}
                        {request.status === "pending" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await cancelLeaveRequest(request.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success(t("requestCancelled"));
                              })
                            }
                          >
                            {t("cancel")}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <RequestLeaveDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        leaveTypes={leaveTypes}
        holidays={holidays}
        employeeScope={employeeScope}
      />
    </div>
  );
}

function RequestLeaveDialog({
  open,
  onOpenChange,
  leaveTypes,
  holidays,
  employeeScope,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leaveTypes: LeaveType[];
  holidays: HolidayScope[];
  employeeScope: EmployeeScope;
}) {
  const [isPending, startTransition] = useTransition();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const t = useTranslations("modules.leave");
  const tc = useTranslations("common");

  const form = useForm({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: {
      leave_type_id: "",
      start_date: "",
      end_date: "",
      reason: "",
    },
  });

  const leaveTypeItems = useMemo(
    () => Object.fromEntries(leaveTypes.map((t) => [t.id, t.name])),
    [leaveTypes],
  );

  const selectedTypeId = useWatch({ control: form.control, name: "leave_type_id" });
  const startDate = useWatch({ control: form.control, name: "start_date" });
  const endDate = useWatch({ control: form.control, name: "end_date" });
  const selectedType = leaveTypes.find((t) => t.id === selectedTypeId);
  const previewDays =
    startDate && endDate
      ? countBusinessDays(
          startDate,
          endDate,
          resolveHolidayDatesInRange(holidays, startDate, endDate, employeeScope),
        )
      : 0;

  function onSubmit(values: LeaveRequestInput) {
    if (selectedType?.requires_attachment && !selectedFile) {
      toast.error(t("attachmentRequired"));
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("leave_type_id", values.leave_type_id);
      formData.set("start_date", values.start_date);
      formData.set("end_date", values.end_date);
      formData.set("reason", values.reason ?? "");
      if (selectedFile) formData.set("attachment", selectedFile);

      const result = await submitLeaveRequest(formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("leaveRequestSubmitted"));
      form.reset();
      setSelectedFile(null);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("requestLeave")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="leave_type_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("leaveType")}</FormLabel>
                  <Select
                    items={leaveTypeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("chooseLeaveType")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {leaveTypes.map((type) => (
                        <SelectItem key={type.id} value={type.id}>
                          {type.name}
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
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("startDate")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("endDate")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {startDate && endDate && (
              <p className="text-xs text-muted-foreground">
                {previewDays > 0
                  ? t("workingDaysPreview", { count: previewDays })
                  : t("noWorkingDaysInRange")}
              </p>
            )}
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("reason")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-1">
              <label className="text-sm font-medium">
                {t("attachment")}
                {selectedType?.requires_attachment && (
                  <span className="text-destructive"> *</span>
                )}
              </label>
              <input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm"
              />
              <p className="text-xs text-muted-foreground">{t("upTo10mb")}</p>
            </div>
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
