"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ListTodo, MoreHorizontal, Plus } from "lucide-react";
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
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/types/task";
import { taskSchema, type TaskInput } from "@/lib/validations/task";
import type { VariantProps } from "class-variance-authority";

import type { MyTaskRow, SelectableProject } from "./page";
import { createOwnTask, deleteOwnTask, updateOwnTask, updateTaskStatus } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const PRIORITY_BADGE_VARIANT: Record<TaskPriority, BadgeVariant> = {
  low: "outline",
  medium: "secondary",
  high: "destructive",
};

function formatDueDate(dueDate: string | null): string {
  if (!dueDate) return "—";
  return new Date(`${dueDate}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyTasksManager({
  tasks,
  selfId,
  projects,
}: {
  tasks: MyTaskRow[];
  selfId: string;
  projects: SelectableProject[];
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<MyTaskRow | null>(null);
  const [deletingTask, setDeletingTask] = useState<MyTaskRow | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);
  const t = useTranslations("modules.tasks");
  const tc = useTranslations("common");
  const tsStatus = useTranslations("statusLabels.taskStatus");
  const tsPriority = useTranslations("statusLabels.taskPriority");

  function openCreate() {
    setEditingTask(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(task: MyTaskRow) {
    setEditingTask(task);
    setFormOpen(true);
  }

  function handleStatusChange(task: MyTaskRow, status: TaskStatus) {
    startTransition(async () => {
      const result = await updateTaskStatus(task.id, { status });
      if ("error" in result) toast.error(result.error);
      else toast.success(t("statusUpdated"));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newTask")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("title")}</TableHead>
              <TableHead>{t("project")}</TableHead>
              <TableHead>{t("priority")}</TableHead>
              <TableHead>{t("dueDate")}</TableHead>
              <TableHead>{t("assignedBy")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={ListTodo}
                    title={t("noTasks")}
                    description={t("noTasksDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              tasks.map((task) => {
                const isOwn = task.assigned_by === selfId;
                return (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium">{task.title}</TableCell>
                    <TableCell className="text-muted-foreground">{task.project?.name ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={PRIORITY_BADGE_VARIANT[task.priority]}>
                        {tsPriority(task.priority)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDueDate(task.due_date)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {isOwn
                        ? t("you")
                        : (task.assigner?.full_name ?? task.assigner?.email ?? "—")}
                    </TableCell>
                    <TableCell>
                      <Select
                        items={TASK_STATUS_LABELS}
                        value={task.status}
                        onValueChange={(value) => handleStatusChange(task, value as TaskStatus)}
                      >
                        <SelectTrigger className="h-8 w-36">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todo">{tsStatus("todo")}</SelectItem>
                          <SelectItem value="in_progress">{tsStatus("in_progress")}</SelectItem>
                          <SelectItem value="done">{tsStatus("done")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      {isOwn && (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(task)}>{tc("edit")}</DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingTask(task)}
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

      <TaskFormDialog
        key={editingTask?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editingTask}
        projects={projects}
      />

      <Dialog open={!!deletingTask} onOpenChange={(open) => !open && setDeletingTask(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteTaskTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteTaskConfirm", { title: deletingTask?.title ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingTask(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingTask) return;
                  const result = await deleteOwnTask(deletingTask.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("taskDeleted"));
                    setDeletingTask(null);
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

function TaskFormDialog({
  open,
  onOpenChange,
  task,
  projects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: MyTaskRow | null;
  projects: SelectableProject[];
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.tasks");
  const tc = useTranslations("common");
  const tsPriority = useTranslations("statusLabels.taskPriority");

  const projectItems = Object.fromEntries(projects.map((p) => [p.id, p.name]));

  const form = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      priority: task?.priority ?? "medium",
      due_date: task?.due_date ?? "",
      project_id: task?.project_id ?? "",
    },
  });

  function onSubmit(values: TaskInput) {
    startTransition(async () => {
      const result = task ? await updateOwnTask(task.id, values) : await createOwnTask(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(task ? t("taskUpdated") : t("taskCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? t("editTask") : t("newTask")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("title")}</FormLabel>
                  <FormControl>
                    <Input placeholder="Finish onboarding checklist" {...field} />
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
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("priority")}</FormLabel>
                    <Select
                      items={TASK_PRIORITY_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">{tsPriority("low")}</SelectItem>
                        <SelectItem value="medium">{tsPriority("medium")}</SelectItem>
                        <SelectItem value="high">{tsPriority("high")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="due_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("dueDateOptional")}</FormLabel>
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
              name="project_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("projectOptional")}</FormLabel>
                  <Select
                    items={projectItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("noProject")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {projects.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : task ? tc("saveChanges") : t("createTask")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
