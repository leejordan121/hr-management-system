"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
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
import { Textarea } from "@/components/ui/textarea";
import type { Branch, Department } from "@/lib/types/company";
import { HOLIDAY_TYPE_LABELS, type Holiday } from "@/lib/types/holiday";
import {
  HOLIDAY_TYPE_VALUES,
  holidaySchema,
  type HolidayInput,
} from "@/lib/validations/holiday";

import { createHoliday, deleteHoliday, updateHoliday } from "./actions";

const NONE = "__none__";

export function HolidaysManager({
  companyId,
  holidays,
  branches,
  departments,
  canManage,
}: {
  companyId: string;
  holidays: Holiday[];
  branches: Branch[];
  departments: Department[];
  canManage: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [deletingHoliday, setDeletingHoliday] = useState<Holiday | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);
  const t = useTranslations("modules.holidays");
  const tAnn = useTranslations("modules.announcements");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.holidayType");

  const branchesById = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const departmentsById = useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments],
  );

  function openCreate() {
    setEditingHoliday(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(holiday: Holiday) {
    setEditingHoliday(holiday);
    setFormOpen(true);
  }

  function scopeLabel(holiday: Holiday) {
    if (holiday.branch_id) return branchesById.get(holiday.branch_id)?.name ?? tAnn("branchScope");
    if (holiday.department_id) return departmentsById.get(holiday.department_id)?.name ?? tAnn("departmentScope");
    return tAnn("companyWide");
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus />
            {t("newHoliday")}
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{tc("date")}</TableHead>
              <TableHead>{tc("type")}</TableHead>
              <TableHead>{t("appliesTo")}</TableHead>
              <TableHead>{t("recurring")}</TableHead>
              {canManage && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {holidays.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManage ? 6 : 5}>
                  <EmptyState
                    icon={CalendarDays}
                    title={t("noHolidays")}
                    description={
                      canManage
                        ? t("noHolidaysAdmin")
                        : t("noHolidaysEmployee")
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              holidays.map((holiday) => (
                <TableRow key={holiday.id}>
                  <TableCell className="font-medium">{holiday.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(`${holiday.date}T00:00:00`).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {tsType(holiday.holiday_type)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {scopeLabel(holiday)}
                  </TableCell>
                  <TableCell>
                    {holiday.is_recurring ? (
                      <Badge variant="secondary">{t("everyYear")}</Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">{t("oneTime")}</span>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(holiday)}>
                            {tc("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeletingHoliday(holiday)}
                          >
                            {tc("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <HolidayFormDialog
        key={editingHoliday?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        companyId={companyId}
        holiday={editingHoliday}
        branches={branches}
        departments={departments}
      />

      <Dialog
        open={!!deletingHoliday}
        onOpenChange={(open) => !open && setDeletingHoliday(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteHolidayTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteHolidayConfirm", { name: deletingHoliday?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingHoliday(null)}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingHoliday) return;
                  const result = await deleteHoliday(deletingHoliday.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("holidayDeleted"));
                    setDeletingHoliday(null);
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

function HolidayFormDialog({
  open,
  onOpenChange,
  companyId,
  holiday,
  branches,
  departments,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  holiday: Holiday | null;
  branches: Branch[];
  departments: Department[];
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.holidays");
  const tc = useTranslations("common");
  const tsType = useTranslations("statusLabels.holidayType");

  const form = useForm({
    resolver: zodResolver(holidaySchema),
    defaultValues: {
      name: holiday?.name ?? "",
      date: holiday?.date ?? "",
      holiday_type: holiday?.holiday_type ?? "company",
      is_recurring: holiday?.is_recurring ?? false,
      branch_id: holiday?.branch_id ?? "",
      department_id: holiday?.department_id ?? "",
      description: holiday?.description ?? "",
    },
  });

  const branchItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
    }),
    [branches, t],
  );
  const departmentItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
    }),
    [departments, t],
  );

  function onSubmit(values: HolidayInput) {
    startTransition(async () => {
      const result = holiday
        ? await updateHoliday(holiday.id, values)
        : await createHoliday(companyId, values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(holiday ? t("holidayUpdated") : t("holidayCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{holiday ? t("editHoliday") : t("newHoliday")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t("holidayName")}</FormLabel>
                    <FormControl>
                      <Input placeholder={t("namePlaceholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tc("date")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="holiday_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tc("type")}</FormLabel>
                    <Select
                      items={HOLIDAY_TYPE_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {HOLIDAY_TYPE_VALUES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {tsType(type)}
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
                name="branch_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("branchOptional")}</FormLabel>
                    <Select
                      items={branchItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {branches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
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
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("departmentOptional")}</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("leaveEmptyHint")}
            </p>
            <FormField
              control={form.control}
              name="is_recurring"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel className="font-normal">
                    {t("repeatsEveryYear")}
                  </FormLabel>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("descriptionOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? tc("saving")
                  : holiday
                    ? tc("saveChanges")
                    : t("createHoliday")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
