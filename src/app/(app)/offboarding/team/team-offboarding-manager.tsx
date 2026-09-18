"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CheckCircle2, Circle, DoorOpen, Plus, Search, SearchX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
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
import {
  CHECKLIST_ITEMS,
  EXIT_TYPE_LABELS,
  type OffboardingChecklist,
  type OffboardingStatus,
} from "@/lib/types/offboarding";
import {
  initiateOffboardingSchema,
  offboardingDetailsSchema,
  type InitiateOffboardingInput,
  type OffboardingDetailsInput,
} from "@/lib/validations/offboarding";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, TeamOffboardingRow } from "./page";
import {
  approveOffboarding,
  completeOffboarding,
  initiateOffboarding,
  rejectOffboarding,
  setChecklistItem,
  updateOffboardingDetails,
  withdrawInitiatedOffboarding,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<OffboardingStatus, BadgeVariant> = {
  requested: "warning",
  active: "secondary",
  completed: "success",
  rejected: "destructive",
  withdrawn: "outline",
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function TeamOffboardingManager({
  cases,
  assignableEmployees,
  selfId,
  canManage,
}: {
  cases: TeamOffboardingRow[];
  assignableEmployees: AssignableEmployee[];
  selfId: string;
  canManage: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);
  const [managing, setManaging] = useState<TeamOffboardingRow | null>(null);
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const t = useTranslations("modules.offboarding");
  const tc = useTranslations("common");
  const tExit = useTranslations("statusLabels.exitType");
  const tStatus = useTranslations("statusLabels.offboardingStatus");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return cases;
    return cases.filter((c) => {
      const name = c.employee?.full_name?.toLowerCase() ?? "";
      const email = c.employee?.email?.toLowerCase() ?? "";
      const employeeNumber = c.employee?.employee_number?.toLowerCase() ?? "";
      return name.includes(query) || email.includes(query) || employeeNumber.includes(query);
    });
  }, [cases, search]);

  function openCreate() {
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function handleApprove(caseId: string) {
    startTransition(async () => {
      const result = await approveOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("caseApproved"));
    });
  }

  function handleReject(caseId: string) {
    startTransition(async () => {
      const result = await rejectOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("caseRejected"));
    });
  }

  function handleWithdraw(caseId: string) {
    startTransition(async () => {
      const result = await withdrawInitiatedOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("caseWithdrawn"));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate} disabled={assignableEmployees.length === 0}>
          <Plus />
          {t("newOffboarding")}
        </Button>
      </div>

      <div className="relative w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={tc("searchEmployeePlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{t("exitType")}</TableHead>
              <TableHead>{t("lastWorkingDay")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-44" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  {cases.length === 0 ? (
                    <EmptyState
                      icon={DoorOpen}
                      title={t("noCases")}
                      description={t("noCasesDescription")}
                    />
                  ) : (
                    <EmptyState
                      icon={SearchX}
                      title={tc("noMatchesTitle")}
                      description={tc("noMatchesDescription")}
                    />
                  )}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    {c.employee?.full_name ?? c.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {c.employee?.employee_number ?? "—"}
                  </TableCell>
                  <TableCell>{tExit(c.exit_type)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(c.last_working_day)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[c.status]}>
                      {tStatus(c.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {c.status === "requested" && canManage && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => handleApprove(c.id)}
                          >
                            <Check className="text-success" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => handleReject(c.id)}
                          >
                            <X className="text-destructive" />
                          </Button>
                        </>
                      )}
                      {c.status === "requested" && c.initiated_by === selfId && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleWithdraw(c.id)}
                        >
                          {t("withdraw")}
                        </Button>
                      )}
                      {c.status === "active" && canManage && (
                        <Button variant="outline" size="sm" onClick={() => setManaging(c)}>
                          {t("manage")}
                        </Button>
                      )}
                      {c.status === "completed" && (
                        <Button variant="outline" size="sm" onClick={() => setManaging(c)}>
                          {tc("view")}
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

      <InitiateOffboardingDialog
        key={newFormNonce}
        open={formOpen}
        onOpenChange={setFormOpen}
        assignableEmployees={assignableEmployees}
      />

      {managing && (
        <ManageCaseDialog
          key={managing.id}
          offboardingCase={managing}
          onOpenChange={(open) => !open && setManaging(null)}
        />
      )}
    </div>
  );
}

function InitiateOffboardingDialog({
  open,
  onOpenChange,
  assignableEmployees,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignableEmployees: AssignableEmployee[];
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.offboarding");
  const tc = useTranslations("common");
  const tExit = useTranslations("statusLabels.exitType");

  const employeeItems = Object.fromEntries(
    assignableEmployees.map((e) => [e.id, e.full_name ?? e.email]),
  );

  const form = useForm({
    resolver: zodResolver(initiateOffboardingSchema),
    defaultValues: {
      employee_id: "",
      exit_type: "resignation" as const,
      reason: "",
      notice_date: "",
      last_working_day: "",
    },
  });

  function onSubmit(values: InitiateOffboardingInput) {
    startTransition(async () => {
      const result = await initiateOffboarding(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("offboardingCaseCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("newOffboardingCase")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="employee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("employee")}</FormLabel>
                  <Select
                    items={employeeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("chooseEmployee")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {assignableEmployees.map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          {employee.full_name ?? employee.email}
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
              name="exit_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("exitType")}</FormLabel>
                  <Select
                    items={EXIT_TYPE_LABELS}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="resignation">{tExit("resignation")}</SelectItem>
                      <SelectItem value="termination">{tExit("termination")}</SelectItem>
                      <SelectItem value="retirement">{tExit("retirement")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="notice_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("noticeDateOptional")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="last_working_day"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("lastWorkingDay")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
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
                {isPending ? t("creating") : t("createCase")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function ManageCaseDialog({
  offboardingCase,
  onOpenChange,
}: {
  offboardingCase: TeamOffboardingRow;
  onOpenChange: (open: boolean) => void;
}) {
  // A completed case is history, not an in-progress one -- reusing this
  // same dialog to VIEW it (rather than building a separate component)
  // means the checklist/details editing below must all be disabled for
  // it, or reopening a finished case would let HR re-edit its details or
  // uncheck/recheck items that already led to it being marked complete.
  const readOnly = offboardingCase.status !== "active";
  const [isPending, startTransition] = useTransition();
  const [checklist, setChecklist] = useState<OffboardingChecklist>(offboardingCase.checklist);
  const allChecked = Object.values(checklist).every(Boolean);
  const t = useTranslations("modules.offboarding");
  const tc = useTranslations("common");
  const tExit = useTranslations("statusLabels.exitType");
  const checklistLabel: Record<string, string> = {
    assets_returned: t("checklistAssetsReturned"),
    access_revoked: t("checklistAccessRevoked"),
    final_settlement_processed: t("checklistFinalSettlementProcessed"),
    exit_interview_completed: t("checklistExitInterviewCompleted"),
  };

  const form = useForm({
    resolver: zodResolver(offboardingDetailsSchema),
    defaultValues: {
      exit_type: offboardingCase.exit_type,
      reason: offboardingCase.reason ?? "",
      notice_date: offboardingCase.notice_date ?? "",
      last_working_day: offboardingCase.last_working_day,
    },
  });

  function onSubmit(values: OffboardingDetailsInput) {
    startTransition(async () => {
      const result = await updateOffboardingDetails(offboardingCase.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("detailsUpdated"));
    });
  }

  function toggleChecklistItem(key: keyof OffboardingChecklist) {
    const nextValue = !checklist[key];
    setChecklist((prev) => ({ ...prev, [key]: nextValue }));
    startTransition(async () => {
      const result = await setChecklistItem(offboardingCase.id, key, nextValue);
      if ("error" in result) {
        toast.error(result.error);
        setChecklist((prev) => ({ ...prev, [key]: !nextValue }));
      }
    });
  }

  function handleComplete() {
    startTransition(async () => {
      const result = await completeOffboarding(offboardingCase.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("offboardingCompleted"));
      onOpenChange(false);
    });
  }

  const employeeName = offboardingCase.employee?.full_name ?? offboardingCase.employee?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {readOnly
              ? t("viewOffboarding", { name: employeeName ?? "" })
              : t("manageOffboarding", { name: employeeName ?? "" })}
          </DialogTitle>
        </DialogHeader>
        {readOnly ? (
          <div className="space-y-1.5 text-sm">
            <p>
              <span className="text-muted-foreground">{t("exitType")}: </span>
              {tExit(offboardingCase.exit_type)}
            </p>
            <p>
              <span className="text-muted-foreground">{t("lastWorkingDay")}: </span>
              {offboardingCase.last_working_day}
            </p>
            {offboardingCase.reason && (
              <p>
                <span className="text-muted-foreground">{t("reasonOptional")}: </span>
                {offboardingCase.reason}
              </p>
            )}
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="exit_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("exitType")}</FormLabel>
                    <Select
                      items={EXIT_TYPE_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="resignation">{tExit("resignation")}</SelectItem>
                        <SelectItem value="termination">{tExit("termination")}</SelectItem>
                        <SelectItem value="retirement">{tExit("retirement")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="notice_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("noticeDateOptional")}</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="last_working_day"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("lastWorkingDay")}</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("reasonOptional")}</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" variant="outline" size="sm" disabled={isPending}>
                {t("saveDetails")}
              </Button>
            </form>
          </Form>
        )}

        <div className="space-y-1.5 border-t pt-4">
          <p className="text-xs font-medium text-muted-foreground">{t("exitChecklist")}</p>
          {CHECKLIST_ITEMS.map((item) =>
            readOnly ? (
              <div key={item.key} className="flex items-center gap-2 text-sm">
                {checklist[item.key] ? (
                  <CheckCircle2 className="size-4 text-success" />
                ) : (
                  <Circle className="size-4 text-muted-foreground" />
                )}
                <span className={checklist[item.key] ? "" : "text-muted-foreground"}>
                  {checklistLabel[item.key]}
                </span>
              </div>
            ) : (
              <label key={item.key} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={checklist[item.key]}
                  onCheckedChange={() => toggleChecklistItem(item.key)}
                  disabled={isPending}
                />
                {checklistLabel[item.key]}
              </label>
            ),
          )}
        </div>

        {!readOnly && (
          <DialogFooter>
            <Button disabled={isPending || !allChecked} onClick={handleComplete}>
              {t("markComplete")}
            </Button>
          </DialogFooter>
        )}
        {readOnly && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {tc("close")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
