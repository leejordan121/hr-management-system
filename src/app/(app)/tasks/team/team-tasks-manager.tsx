"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ListTodo, MoreHorizontal, Plus } from "lucide-react";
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
import { assignedTaskSchema, type AssignedTaskInput } from "@/lib/validations/task";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, SelectableProject, TeamTaskRow } from "./page";
import {
  createAssignedTask,
  deleteAssignedTask,
  updateAssignedTask,
  updateTeamTaskStatus,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<TaskStatus, BadgeVariant> = {
  todo: "outline",
  in_progress: "warning",
  done: "success",
};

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

export function TeamTasksManager({
  tasks,
  assignableEmployees,
  selfId,
  canManageAll,
  projects,
}: {
  tasks: TeamTaskRow[];
  assignableEmployees: AssignableEmployee[];
  selfId: string;
  canManageAll: boolean;
  projects: SelectableProject[];
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TeamTaskRow | null>(null);
  const [deletingTask, setDeletingTask] = useState<TeamTaskRow | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingTask(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(task: TeamTaskRow) {
    setEditingTask(task);
    setFormOpen(true);
  }

  function handleStatusChange(task: TeamTaskRow, status: TaskStatus) {
    startTransition(async () => {
      const result = await updateTeamTaskStatus(task.id, { status });
      if ("error" in result) toast.error(result.error);
      else toast.success("Status updated");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate} disabled={assignableEmployees.length === 0}>
          <Plus />
          New task
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Assignee</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Due date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={ListTodo}
                    title="No team tasks yet"
                    description="Assign a task to a report to start tracking their work here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              tasks.map((task) => {
                const canManage = canManageAll || task.assigned_by === selfId;
                return (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium">
                      {task.assignee?.full_name ?? task.assignee?.email ?? "—"}
                    </TableCell>
                    <TableCell>{task.title}</TableCell>
                    <TableCell className="text-muted-foreground">{task.project?.name ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={PRIORITY_BADGE_VARIANT[task.priority]}>
                        {TASK_PRIORITY_LABELS[task.priority]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDueDate(task.due_date)}
                    </TableCell>
                    <TableCell>
                      {canManage ? (
                        <Select
                          items={TASK_STATUS_LABELS}
                          value={task.status}
                          onValueChange={(value) => handleStatusChange(task, value as TaskStatus)}
                        >
                          <SelectTrigger className="h-8 w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="todo">To Do</SelectItem>
                            <SelectItem value="in_progress">In Progress</SelectItem>
                            <SelectItem value="done">Done</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant={STATUS_BADGE_VARIANT[task.status]}>
                          {TASK_STATUS_LABELS[task.status]}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(task)}>Edit</DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeletingTask(task)}
                            >
                              Delete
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
        assignableEmployees={assignableEmployees}
        projects={projects}
      />

      <Dialog open={!!deletingTask} onOpenChange={(open) => !open && setDeletingTask(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete task</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingTask?.title}</strong>? This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingTask(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingTask) return;
                  const result = await deleteAssignedTask(deletingTask.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Task deleted");
                    setDeletingTask(null);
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

function TaskFormDialog({
  open,
  onOpenChange,
  task,
  assignableEmployees,
  projects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TeamTaskRow | null;
  assignableEmployees: AssignableEmployee[];
  projects: SelectableProject[];
}) {
  const [isPending, startTransition] = useTransition();

  const employeeItems = Object.fromEntries(
    assignableEmployees.map((e) => [e.id, e.full_name ?? e.email]),
  );
  const projectItems = Object.fromEntries(projects.map((p) => [p.id, p.name]));

  const form = useForm({
    resolver: zodResolver(assignedTaskSchema),
    defaultValues: {
      assignee_id: task?.assignee_id ?? "",
      title: task?.title ?? "",
      description: task?.description ?? "",
      priority: task?.priority ?? "medium",
      due_date: task?.due_date ?? "",
      project_id: task?.project_id ?? "",
    },
  });

  function onSubmit(values: AssignedTaskInput) {
    startTransition(async () => {
      const result = task
        ? await updateAssignedTask(task.id, values)
        : await createAssignedTask(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(task ? "Task updated" : "Task created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="assignee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assignee</FormLabel>
                  <Select
                    items={employeeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!!task}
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
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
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
                  <FormLabel>Description</FormLabel>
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
                    <FormLabel>Priority</FormLabel>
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
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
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
                    <FormLabel>Due date (optional)</FormLabel>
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
                  <FormLabel>Project (optional)</FormLabel>
                  <Select
                    items={projectItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="No project" />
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
                {isPending ? "Saving..." : task ? "Save changes" : "Create task"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
