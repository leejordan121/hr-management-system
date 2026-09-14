"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  LATE_DEDUCTION_TYPE_LABELS,
  type AttendancePolicy,
  type LateDeductionType,
} from "@/lib/types/attendance-policy";
import {
  attendancePolicySchema,
  type AttendancePolicyInput,
} from "@/lib/validations/attendance-policy";

import { deleteAttendancePolicy, upsertAttendancePolicy } from "./actions";

type Shift = { id: string; name: string };

export function AttendancePolicyManager({
  policies,
  shifts,
}: {
  policies: AttendancePolicy[];
  shifts: Shift[];
}) {
  const t = useTranslations("modules.company.attendancePolicy");
  const tc = useTranslations("common");
  const [formShiftId, setFormShiftId] = useState<string | "new" | null>(null);
  const [deletingPolicy, setDeletingPolicy] = useState<AttendancePolicy | null>(null);
  const [isPending, startTransition] = useTransition();

  const defaultPolicy = policies.find((p) => p.shift_id === null) ?? null;
  const overrides = policies.filter((p) => p.shift_id !== null);
  const overriddenShiftIds = new Set(overrides.map((o) => o.shift_id));
  const availableShifts = shifts.filter((s) => !overriddenShiftIds.has(s.id));
  const shiftNameById = new Map(shifts.map((s) => [s.id, s.name]));

  const formPolicy =
    formShiftId === null
      ? null
      : formShiftId === "new"
        ? null
        : formShiftId === ""
          ? defaultPolicy
          : (overrides.find((o) => o.shift_id === formShiftId) ?? null);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium">{t("defaultTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("defaultDescription")}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setFormShiftId("")}>
            {defaultPolicy ? tc("edit") : t("configure")}
          </Button>
        </div>
        {defaultPolicy && <PolicySummary policy={defaultPolicy} t={t} />}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium">{t("overridesTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("overridesDescription")}</p>
          </div>
          {availableShifts.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setFormShiftId("new")}>
              <Plus />
              {t("addOverride")}
            </Button>
          )}
        </div>

        <div className="mt-4 overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("shiftColumn")}</TableHead>
                <TableHead>{t("lateDeductionColumn")}</TableHead>
                <TableHead>{t("halfDayColumn")}</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {overrides.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">
                    {t("noOverrides")}
                  </TableCell>
                </TableRow>
              ) : (
                overrides.map((policy) => (
                  <TableRow key={policy.id}>
                    <TableCell className="font-medium">
                      {shiftNameById.get(policy.shift_id as string) ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={policy.late_deduction_enabled ? "success" : "outline"}>
                        {policy.late_deduction_enabled ? tc("active") : tc("inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={policy.half_day_enabled ? "success" : "outline"}>
                        {policy.half_day_enabled ? tc("active") : tc("inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setFormShiftId(policy.shift_id as string)}>
                            {tc("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onClick={() => setDeletingPolicy(policy)}>
                            {tc("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <PolicyFormDialog
        key={formShiftId ?? "closed"}
        open={formShiftId !== null}
        onOpenChange={(open) => !open && setFormShiftId(null)}
        policy={formPolicy}
        fixedShiftId={formShiftId === "" ? "" : formShiftId === "new" ? null : formShiftId}
        availableShifts={availableShifts}
      />

      <Dialog open={!!deletingPolicy} onOpenChange={(open) => !open && setDeletingPolicy(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteOverride")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteOverrideConfirm", {
              name: deletingPolicy ? (shiftNameById.get(deletingPolicy.shift_id as string) ?? "") : "",
            })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingPolicy(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingPolicy) return;
                  const result = await deleteAttendancePolicy(deletingPolicy.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("overrideDeleted"));
                    setDeletingPolicy(null);
                  }
                })
              }
            >
              {tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PolicySummary({
  policy,
  t,
}: {
  policy: AttendancePolicy;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2 text-sm">
      <Badge variant={policy.late_deduction_enabled ? "success" : "outline"}>
        {t("lateDeductionColumn")}: {policy.late_deduction_enabled ? tLateType(t, policy.late_deduction_type) : t("off")}
      </Badge>
      <Badge variant={policy.half_day_enabled ? "success" : "outline"}>
        {t("halfDayColumn")}:{" "}
        {policy.half_day_enabled ? t("halfDayAfterMinutes", { minutes: policy.half_day_threshold_minutes ?? 0 }) : t("off")}
      </Badge>
    </div>
  );
}

function tLateType(t: ReturnType<typeof useTranslations>, type: LateDeductionType | null): string {
  if (!type) return t("off");
  return LATE_DEDUCTION_TYPE_LABELS[type];
}

function PolicyFormDialog({
  open,
  onOpenChange,
  policy,
  fixedShiftId,
  availableShifts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy: AttendancePolicy | null;
  // "" = company default, a uuid = a specific already-chosen shift, null =
  // "new override" (the user must still pick which shift in the dialog).
  fixedShiftId: string | null;
  availableShifts: Shift[];
}) {
  const t = useTranslations("modules.company.attendancePolicy");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(attendancePolicySchema),
    defaultValues: {
      shift_id: (fixedShiftId ?? policy?.shift_id ?? "") as string,
      late_deduction_enabled: policy?.late_deduction_enabled ?? false,
      late_deduction_type: policy?.late_deduction_type ?? undefined,
      late_deduction_amount: policy?.late_deduction_amount ?? "",
      max_daily_deduction: policy?.max_daily_deduction ?? "",
      max_monthly_deduction: policy?.max_monthly_deduction ?? "",
      half_day_enabled: policy?.half_day_enabled ?? false,
      half_day_threshold_minutes: policy?.half_day_threshold_minutes ?? "",
      absent_threshold_minutes: policy?.absent_threshold_minutes ?? "",
      early_checkout_enabled: policy?.early_checkout_enabled ?? false,
      early_checkout_grace_minutes: policy?.early_checkout_grace_minutes ?? "",
      early_checkout_deduction_enabled: policy?.early_checkout_deduction_enabled ?? false,
      overtime_enabled: policy?.overtime_enabled ?? false,
      overtime_min_minutes: policy?.overtime_min_minutes ?? "",
      overtime_rate_multiplier: policy?.overtime_rate_multiplier ?? "",
    },
  });

  const lateDeductionEnabled = form.watch("late_deduction_enabled");
  const halfDayEnabled = form.watch("half_day_enabled");
  const earlyCheckoutEnabled = form.watch("early_checkout_enabled");
  const overtimeEnabled = form.watch("overtime_enabled");

  function onSubmit(values: AttendancePolicyInput) {
    startTransition(async () => {
      const result = await upsertAttendancePolicy(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("policySaved"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{fixedShiftId === "" ? t("defaultTitle") : t("overrideFormTitle")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {fixedShiftId === null && (
              <FormField
                control={form.control}
                name="shift_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("shiftColumn")}</FormLabel>
                    <Select
                      items={Object.fromEntries(availableShifts.map((s) => [s.id, s.name]))}
                      value={field.value}
                      onValueChange={(value) => value && field.onChange(value)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t("chooseShift")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {availableShifts.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <section className="space-y-3 rounded-lg border p-3">
              <FormField
                control={form.control}
                name="late_deduction_enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">{t("lateDeductionEnabled")}</FormLabel>
                  </FormItem>
                )}
              />
              {lateDeductionEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="late_deduction_type"
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>{t("lateDeductionType")}</FormLabel>
                        <Select
                          items={LATE_DEDUCTION_TYPE_LABELS}
                          value={field.value ?? ""}
                          onValueChange={(value) => value && field.onChange(value)}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder={t("chooseType")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {Object.entries(LATE_DEDUCTION_TYPE_LABELS).map(([value, label]) => (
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
                    name="late_deduction_amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("lateDeductionAmount")}</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min={0} step="0.01" value={field.value as number | string} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="max_daily_deduction"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("maxDailyDeduction")}</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min={0} step="0.01" value={field.value as number | string} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="max_monthly_deduction"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("maxMonthlyDeduction")}</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min={0} step="0.01" value={field.value as number | string} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-lg border p-3">
              <FormField
                control={form.control}
                name="half_day_enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">{t("halfDayEnabled")}</FormLabel>
                  </FormItem>
                )}
              />
              {halfDayEnabled && (
                <FormField
                  control={form.control}
                  name="half_day_threshold_minutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("halfDayThreshold")}</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" min={0} className="w-32" value={field.value as number | string} />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">{t("halfDayThresholdHint")}</p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </section>

            <section className="space-y-3 rounded-lg border border-dashed p-3">
              <p className="text-xs text-muted-foreground">{t("notYetAppliedNote")}</p>
              <FormField
                control={form.control}
                name="absent_threshold_minutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("absentThreshold")}</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min={0} className="w-32" value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="early_checkout_enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">{t("earlyCheckoutEnabled")}</FormLabel>
                  </FormItem>
                )}
              />
              {earlyCheckoutEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="early_checkout_grace_minutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("earlyCheckoutGrace")}</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min={0} value={field.value as number | string} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="early_checkout_deduction_enabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-2 space-y-0 self-end pb-2">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="font-normal">{t("earlyCheckoutDeduction")}</FormLabel>
                      </FormItem>
                    )}
                  />
                </div>
              )}
              <FormField
                control={form.control}
                name="overtime_enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">{t("overtimeEnabled")}</FormLabel>
                  </FormItem>
                )}
              />
              {overtimeEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="overtime_min_minutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("overtimeMinMinutes")}</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min={0} value={field.value as number | string} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="overtime_rate_multiplier"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("overtimeRateMultiplier")}</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min={1} step="0.1" value={field.value as number | string} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </section>

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : tc("saveChanges")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
