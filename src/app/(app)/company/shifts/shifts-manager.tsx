"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, MoreHorizontal, Plus } from "lucide-react";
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
import {
  formatTimeOfDay,
  formatWorkingDays,
  WEEKDAY_LABELS,
  WEEKDAY_VALUES,
  type Shift,
} from "@/lib/types/shift";
import { shiftSchema, type ShiftInput } from "@/lib/validations/shift";

import { createShift, deleteShift, updateShift } from "./actions";

export function ShiftsManager({
  companyId,
  shifts,
  canManage,
}: {
  companyId: string;
  shifts: Shift[];
  canManage: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [deletingShift, setDeletingShift] = useState<Shift | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingShift(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(shift: Shift) {
    setEditingShift(shift);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus />
            New shift
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Hours</TableHead>
              <TableHead>Break</TableHead>
              <TableHead>Working days</TableHead>
              <TableHead>Status</TableHead>
              {canManage && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shifts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManage ? 6 : 5}>
                  <EmptyState
                    icon={Clock}
                    title="No shifts yet"
                    description={
                      canManage
                        ? "Create your first shift, e.g. Monday-Friday 9:00-17:00."
                        : "Your company hasn't set up any shifts yet."
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              shifts.map((shift) => (
                <TableRow key={shift.id}>
                  <TableCell className="font-medium">{shift.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatTimeOfDay(shift.start_time)} –{" "}
                    {formatTimeOfDay(shift.end_time)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {shift.break_start && shift.break_end
                      ? `${formatTimeOfDay(shift.break_start)} – ${formatTimeOfDay(shift.break_end)}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatWorkingDays(shift.working_days)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={shift.is_active ? "success" : "outline"}>
                      {shift.is_active ? "Active" : "Inactive"}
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
                          <DropdownMenuItem onClick={() => openEdit(shift)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeletingShift(shift)}
                          >
                            Delete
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

      <ShiftFormDialog
        key={editingShift?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        companyId={companyId}
        shift={editingShift}
      />

      <Dialog
        open={!!deletingShift}
        onOpenChange={(open) => !open && setDeletingShift(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete shift</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingShift?.name}</strong>? Employees and
            departments assigned to it just lose the assignment.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingShift(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingShift) return;
                  const result = await deleteShift(deletingShift.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Shift deleted");
                    setDeletingShift(null);
                  }
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ShiftFormDialog({
  open,
  onOpenChange,
  companyId,
  shift,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  shift: Shift | null;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(shiftSchema),
    defaultValues: {
      name: shift?.name ?? "",
      start_time: shift?.start_time.slice(0, 5) ?? "09:00",
      end_time: shift?.end_time.slice(0, 5) ?? "17:00",
      break_start: shift?.break_start?.slice(0, 5) ?? "",
      break_end: shift?.break_end?.slice(0, 5) ?? "",
      working_days: shift?.working_days ?? [1, 2, 3, 4, 5],
      grace_minutes: shift?.grace_minutes ?? 15,
      is_active: shift?.is_active ?? true,
    },
  });

  function onSubmit(values: ShiftInput) {
    startTransition(async () => {
      const result = shift
        ? await updateShift(shift.id, values)
        : await createShift(companyId, values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(shift ? "Shift updated" : "Shift created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{shift ? "Edit shift" : "New shift"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Shift name</FormLabel>
                  <FormControl>
                    <Input placeholder="Morning Shift" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="start_time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start time</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End time</FormLabel>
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
                    <FormLabel>Break start</FormLabel>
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
                    <FormLabel>Break end</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="grace_minutes"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Grace period before late (minutes)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min={0}
                        max={180}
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
              name="working_days"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Working days</FormLabel>
                  <div className="flex flex-wrap gap-3">
                    {WEEKDAY_VALUES.map((day) => (
                      <label
                        key={day}
                        className="flex items-center gap-1.5 text-sm"
                      >
                        <Checkbox
                          checked={field.value.includes(day)}
                          onCheckedChange={(checked) => {
                            field.onChange(
                              checked
                                ? [...field.value, day]
                                : field.value.filter((d: number) => d !== day),
                            );
                          }}
                        />
                        {WEEKDAY_LABELS[day]}
                      </label>
                    ))}
                  </div>
                  <FormMessage />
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
                  <FormLabel className="font-normal">Active</FormLabel>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Saving..."
                  : shift
                    ? "Save changes"
                    : "Create shift"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
