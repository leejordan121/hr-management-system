"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, MoreHorizontal, Plus, Target } from "lucide-react";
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
import { GOAL_STATUS_LABELS, isGoalOverdue, type GoalStatus } from "@/lib/types/goal";
import { assignedGoalSchema, type AssignedGoalInput } from "@/lib/validations/goal";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, TeamGoalRow } from "./page";
import {
  createAssignedGoal,
  deleteAssignedGoal,
  updateAssignedGoal,
  updateTeamGoalProgress,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<GoalStatus, BadgeVariant> = {
  not_started: "outline",
  in_progress: "warning",
  completed: "success",
};

function formatDeadline(deadline: string | null): string {
  if (!deadline) return "—";
  return new Date(`${deadline}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function TeamGoalsManager({
  goals,
  assignableEmployees,
  selfId,
  canManageAll,
}: {
  goals: TeamGoalRow[];
  assignableEmployees: AssignableEmployee[];
  selfId: string;
  canManageAll: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<TeamGoalRow | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<TeamGoalRow | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);
  const t = useTranslations("modules.goals");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.goalStatus");

  function openCreate() {
    setEditingGoal(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(goal: TeamGoalRow) {
    setEditingGoal(goal);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate} disabled={assignableEmployees.length === 0}>
          <Plus />
          {t("newGoal")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("goal")}</TableHead>
              <TableHead>{t("target")}</TableHead>
              <TableHead>{t("deadline")}</TableHead>
              <TableHead>{t("progress")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {goals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={Target}
                    title={t("noTeamGoals")}
                    description={t("noTeamGoalsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              goals.map((goal) => {
                const canManage = canManageAll || goal.assigned_by === selfId;
                const overdue = isGoalOverdue(goal);
                return (
                  <TableRow key={goal.id}>
                    <TableCell className="font-medium">
                      {goal.employee?.full_name ?? goal.employee?.email ?? "—"}
                    </TableCell>
                    <TableCell>{goal.title}</TableCell>
                    <TableCell className="text-muted-foreground">{goal.target ?? "—"}</TableCell>
                    <TableCell className={overdue ? "text-destructive" : "text-muted-foreground"}>
                      {formatDeadline(goal.deadline)}
                      {overdue && <span className="ml-1 text-xs">{t("overdue")}</span>}
                    </TableCell>
                    <TableCell className="w-48">
                      {canManage ? (
                        <ProgressEditor goal={goal} />
                      ) : (
                        <span className="text-muted-foreground">{goal.progress}%</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[goal.status]}>
                        {ts(goal.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(goal)}>{tc("edit")}</DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingGoal(goal)}
                            >
                              {tc("delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <GoalFormDialog
        key={editingGoal?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        goal={editingGoal}
        assignableEmployees={assignableEmployees}
      />

      <Dialog open={!!deletingGoal} onOpenChange={(open) => !open && setDeletingGoal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteGoalTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteGoalConfirm", { title: deletingGoal?.title ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingGoal(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingGoal) return;
                  const result = await deleteAssignedGoal(deletingGoal.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("goalDeleted"));
                    setDeletingGoal(null);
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

function ProgressEditor({ goal }: { goal: TeamGoalRow }) {
  const [progress, setProgress] = useState(goal.progress);
  const [status, setStatus] = useState(goal.status);
  const [isPending, startTransition] = useTransition();
  const dirty = progress !== goal.progress || status !== goal.status;
  const t = useTranslations("modules.goals");
  const ts = useTranslations("statusLabels.goalStatus");

  function save() {
    startTransition(async () => {
      const result = await updateTeamGoalProgress(goal.id, { progress, status });
      if ("error" in result) toast.error(result.error);
      else toast.success(t("progressUpdated"));
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        min={0}
        max={100}
        value={progress}
        onChange={(e) => setProgress(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
        className="h-8 w-16"
      />
      <span className="text-xs text-muted-foreground">%</span>
      <Select
        items={GOAL_STATUS_LABELS}
        value={status}
        onValueChange={(value) => setStatus(value as GoalStatus)}
      >
        <SelectTrigger className="h-8 w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="not_started">{ts("not_started")}</SelectItem>
          <SelectItem value="in_progress">{ts("in_progress")}</SelectItem>
          <SelectItem value="completed">{ts("completed")}</SelectItem>
        </SelectContent>
      </Select>
      {dirty && (
        <Button size="icon-sm" variant="ghost" disabled={isPending} onClick={save}>
          <Check />
        </Button>
      )}
    </div>
  );
}

function GoalFormDialog({
  open,
  onOpenChange,
  goal,
  assignableEmployees,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: TeamGoalRow | null;
  assignableEmployees: AssignableEmployee[];
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.goals");
  const tc = useTranslations("common");

  const employeeItems = Object.fromEntries(
    assignableEmployees.map((e) => [e.id, e.full_name ?? e.email]),
  );

  const form = useForm({
    resolver: zodResolver(assignedGoalSchema),
    defaultValues: {
      employee_id: goal?.employee_id ?? "",
      title: goal?.title ?? "",
      description: goal?.description ?? "",
      target: goal?.target ?? "",
      deadline: goal?.deadline ?? "",
    },
  });

  function onSubmit(values: AssignedGoalInput) {
    startTransition(async () => {
      const result = goal
        ? await updateAssignedGoal(goal.id, values)
        : await createAssignedGoal(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(goal ? t("goalUpdated") : t("goalCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{goal ? t("editGoal") : t("newGoal")}</DialogTitle>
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
                    disabled={!!goal}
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
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("goal")}</FormLabel>
                  <FormControl>
                    <Input placeholder="Increase sales by 20%" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("description")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="target"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("targetOptional")}</FormLabel>
                    <FormControl>
                      <Input placeholder="20% increase" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="deadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("deadlineOptional")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : goal ? tc("saveChanges") : t("createGoal")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
