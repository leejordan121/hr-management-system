"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, DoorOpen, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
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
  OFFBOARDING_STATUS_LABELS,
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

  function openCreate() {
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function handleApprove(caseId: string) {
    startTransition(async () => {
      const result = await approveOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Case approved");
    });
  }

  function handleReject(caseId: string) {
    startTransition(async () => {
      const result = await rejectOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Case rejected");
    });
  }

  function handleWithdraw(caseId: string) {
    startTransition(async () => {
      const result = await withdrawInitiatedOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Case withdrawn");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate} disabled={assignableEmployees.length === 0}>
          <Plus />
          New offboarding
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Exit type</TableHead>
              <TableHead>Last working day</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-44" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {cases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={DoorOpen}
                    title="No offboarding cases"
                    description="Resignations and exits you initiate or your reports submit will show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              cases.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    {c.employee?.full_name ?? c.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell>{EXIT_TYPE_LABELS[c.exit_type]}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(c.last_working_day)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[c.status]}>
                      {OFFBOARDING_STATUS_LABELS[c.status]}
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
                          Withdraw
                        </Button>
                      )}
                      {c.status === "active" && canManage && (
                        <Button variant="outline" size="sm" onClick={() => setManaging(c)}>
                          Manage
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
      toast.success("Offboarding case created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New offboarding case</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="employee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select
                    items={employeeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose an employee" />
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
                  <FormLabel>Exit type</FormLabel>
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
                      <SelectItem value="resignation">Resignation</SelectItem>
                      <SelectItem value="termination">Termination</SelectItem>
                      <SelectItem value="retirement">Retirement</SelectItem>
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
                    <FormLabel>Notice date (optional)</FormLabel>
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
                    <FormLabel>Last working day</FormLabel>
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
                  <FormLabel>Reason (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Create case"}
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
  const [isPending, startTransition] = useTransition();
  const [checklist, setChecklist] = useState<OffboardingChecklist>(offboardingCase.checklist);
  const allChecked = Object.values(checklist).every(Boolean);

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
      toast.success("Details updated");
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
      toast.success("Offboarding completed");
      onOpenChange(false);
    });
  }

  const employeeName = offboardingCase.employee?.full_name ?? offboardingCase.employee?.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Manage offboarding · {employeeName}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="exit_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Exit type</FormLabel>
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
                      <SelectItem value="resignation">Resignation</SelectItem>
                      <SelectItem value="termination">Termination</SelectItem>
                      <SelectItem value="retirement">Retirement</SelectItem>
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
                    <FormLabel>Notice date (optional)</FormLabel>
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
                    <FormLabel>Last working day</FormLabel>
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
                  <FormLabel>Reason (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" variant="outline" size="sm" disabled={isPending}>
              Save details
            </Button>
          </form>
        </Form>

        <div className="space-y-1.5 border-t pt-4">
          <p className="text-xs font-medium text-muted-foreground">Exit checklist</p>
          {CHECKLIST_ITEMS.map((item) => (
            <label key={item.key} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={checklist[item.key]}
                onCheckedChange={() => toggleChecklistItem(item.key)}
                disabled={isPending}
              />
              {item.label}
            </label>
          ))}
        </div>

        <DialogFooter>
          <Button disabled={isPending || !allChecked} onClick={handleComplete}>
            Mark complete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
