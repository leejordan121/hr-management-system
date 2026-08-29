"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LeaveType } from "@/lib/types/leave";
import { leaveTypeSchema, type LeaveTypeInput } from "@/lib/validations/leave";

import { createLeaveType, deleteLeaveType, updateLeaveType } from "./actions";

export function LeaveTypesManager({
  companyId,
  leaveTypes,
  canManage,
}: {
  companyId: string;
  leaveTypes: LeaveType[];
  canManage: boolean;
}) {
  const t = useTranslations("modules.company.leaveTypes");
  const tc = useTranslations("common");
  const [formOpen, setFormOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveType | null>(null);
  const [deletingType, setDeletingType] = useState<LeaveType | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingType(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(type: LeaveType) {
    setEditingType(type);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus />
            {t("newLeaveType")}
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{t("paid")}</TableHead>
              <TableHead>{t("requiresAttachment")}</TableHead>
              <TableHead>{t("defaultAllocation")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              {canManage && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {leaveTypes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManage ? 6 : 5}>
                  <EmptyState
                    icon={CalendarDays}
                    title={t("noLeaveTypesTitle")}
                    description={
                      canManage
                        ? t("noLeaveTypesDescriptionManage")
                        : t("noLeaveTypesDescriptionView")
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              leaveTypes.map((type) => (
                <TableRow key={type.id}>
                  <TableCell className="font-medium">{type.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {type.is_paid ? t("paid") : t("unpaid")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {type.requires_attachment ? tc("yes") : tc("no")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {t("daysPerYear", { count: type.default_allocation_days })}
                  </TableCell>
                  <TableCell>
                    <Badge variant={type.is_active ? "success" : "outline"}>
                      {type.is_active ? tc("active") : tc("inactive")}
                    </Badge>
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
                          <DropdownMenuItem onClick={() => openEdit(type)}>
                            {tc("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeletingType(type)}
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

      <LeaveTypeFormDialog
        key={editingType?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        companyId={companyId}
        leaveType={editingType}
      />

      <Dialog
        open={!!deletingType}
        onOpenChange={(open) => !open && setDeletingType(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteLeaveType")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingType?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingType(null)}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingType) return;
                  const result = await deleteLeaveType(deletingType.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("leaveTypeDeleted"));
                    setDeletingType(null);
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

function LeaveTypeFormDialog({
  open,
  onOpenChange,
  companyId,
  leaveType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  leaveType: LeaveType | null;
}) {
  const t = useTranslations("modules.company.leaveTypes");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(leaveTypeSchema),
    defaultValues: {
      name: leaveType?.name ?? "",
      is_paid: leaveType?.is_paid ?? true,
      requires_attachment: leaveType?.requires_attachment ?? false,
      default_allocation_days: leaveType?.default_allocation_days ?? 0,
      is_active: leaveType?.is_active ?? true,
    },
  });

  function onSubmit(values: LeaveTypeInput) {
    startTransition(async () => {
      const result = leaveType
        ? await updateLeaveType(leaveType.id, values)
        : await createLeaveType(companyId, values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(leaveType ? t("leaveTypeUpdated") : t("leaveTypeCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {leaveType ? t("editLeaveType") : t("newLeaveType")}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("name")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="default_allocation_days"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("defaultAllocationDaysPerYear")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={0}
                      max={365}
                      step={0.5}
                      value={field.value as number}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="is_paid"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel className="font-normal">{t("paidLeave")}</FormLabel>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="requires_attachment"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel className="font-normal">
                    {t("requiresAttachmentHint")}
                  </FormLabel>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel className="font-normal">{tc("active")}</FormLabel>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? tc("saving")
                  : leaveType
                    ? tc("saveChanges")
                    : t("createLeaveType")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
