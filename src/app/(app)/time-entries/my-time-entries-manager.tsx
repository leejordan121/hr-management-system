"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Pencil, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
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
import type { TimeEntryStatus } from "@/lib/types/time-entry";
import { timeEntrySchema, type TimeEntryInput } from "@/lib/validations/time-entry";
import type { VariantProps } from "class-variance-authority";

import type { MyTimeEntryRow, TaggableTask } from "./page";
import {
  deleteTimeEntry,
  saveTimeEntry,
  submitTimeEntry,
  withdrawTimeEntry,
} from "./actions";

const NONE = "__none__";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<TimeEntryStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function formatDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyTimeEntriesManager({
  entries,
  tasks,
}: {
  entries: MyTimeEntryRow[];
  tasks: TaggableTask[];
}) {
  const t = useTranslations("modules.timeEntries");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.expense");
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MyTimeEntryRow | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<MyTimeEntryRow | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingEntry(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(entry: MyTimeEntryRow) {
    setEditingEntry(entry);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newTimeEntry")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("date")}</TableHead>
              <TableHead>{t("task")}</TableHead>
              <TableHead>{t("hours")}</TableHead>
              <TableHead>{t("description")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Clock}
                    title={t("noEntriesTitle")}
                    description={t("noEntriesDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              entries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-muted-foreground">
                    {formatDate(entry.entry_date)}
                  </TableCell>
                  <TableCell className="font-medium">{entry.task?.title ?? "—"}</TableCell>
                  <TableCell>{entry.hours}</TableCell>
                  <TableCell className="max-w-64 truncate text-muted-foreground">
                    {entry.description ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[entry.status]}>
                      {tStatus(entry.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {entry.status === "draft" && (
                        <>
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(entry)}>
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await submitTimeEntry(entry.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success(t("entrySubmitted"));
                              })
                            }
                          >
                            <Send />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeletingEntry(entry)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </>
                      )}
                      {(entry.status === "submitted" || entry.status === "rejected") && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await withdrawTimeEntry(entry.id);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(t("entryWithdrawn"));
                            })
                          }
                        >
                          <Undo2 />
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

      <TimeEntryFormDialog
        key={editingEntry?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        tasks={tasks}
        entry={editingEntry}
      />

      <Dialog open={!!deletingEntry} onOpenChange={(open) => !open && setDeletingEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteTimeEntry")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm")}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingEntry(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingEntry) return;
                  const result = await deleteTimeEntry(deletingEntry.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("entryDeleted"));
                    setDeletingEntry(null);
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

function TimeEntryFormDialog({
  open,
  onOpenChange,
  tasks,
  entry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: TaggableTask[];
  entry: MyTimeEntryRow | null;
}) {
  const t = useTranslations("modules.timeEntries");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(timeEntrySchema),
    defaultValues: {
      task_id: entry?.task_id ?? "",
      entry_date: entry?.entry_date ?? "",
      hours: entry?.hours ?? undefined,
      description: entry?.description ?? "",
    },
  });

  const taskItems = useMemo(
    () => ({ [NONE]: t("none"), ...Object.fromEntries(tasks.map((task) => [task.id, task.title])) }),
    [tasks, t],
  );

  function submitForm(values: TimeEntryInput, submit: boolean) {
    startTransition(async () => {
      const result = await saveTimeEntry(entry?.id ?? null, values, submit);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(submit ? t("entrySubmitted") : t("draftSaved"));
      form.reset();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{entry ? t("editTimeEntry") : t("newTimeEntry")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4">
            <FormField
              control={form.control}
              name="task_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("taskOptional")}</FormLabel>
                  <Select
                    items={taskItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("noSpecificTask")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("none")}</SelectItem>
                      {tasks.map((task) => (
                        <SelectItem key={task.id} value={task.id}>
                          {task.title}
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
                name="entry_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("date")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="hours"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("hours")}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min={0}
                        max={24}
                        step={0.25}
                        value={field.value as number}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("description")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, false))}
              >
                {t("saveAsDraft")}
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, true))}
              >
                {isPending ? tc("saving") : t("saveAndSubmit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
