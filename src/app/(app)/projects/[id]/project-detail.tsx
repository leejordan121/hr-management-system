"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ListTodo, Trash2, Users } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, type TaskPriority, type TaskStatus } from "@/lib/types/task";
import { PROJECT_STATUS_LABELS, type Project, type ProjectStatus } from "@/lib/types/project";
import { projectSchema, type ProjectInput } from "@/lib/validations/project";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, ProjectMemberRow, ProjectTaskRow } from "./page";
import { addProjectMember, removeProjectMember, updateProject } from "../actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const PROJECT_STATUS_BADGE_VARIANT: Record<ProjectStatus, BadgeVariant> = {
  active: "success",
  on_hold: "warning",
  completed: "secondary",
  archived: "outline",
};

const TASK_STATUS_BADGE_VARIANT: Record<TaskStatus, BadgeVariant> = {
  todo: "outline",
  in_progress: "warning",
  done: "success",
};

const TASK_PRIORITY_BADGE_VARIANT: Record<TaskPriority, BadgeVariant> = {
  low: "outline",
  medium: "secondary",
  high: "destructive",
};

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// added_at is a full timestamptz, not a date-only column -- appending
// "T00:00:00" like formatDate does would double up the time component and
// produce an Invalid Date.
function formatTimestamp(d: string): string {
  return new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ProjectDetail({
  project,
  members,
  tasks,
  totalHours,
  canManage,
  isAdminOrHr,
  employees,
}: {
  project: Project & { owner: { full_name: string | null; email: string } | null };
  members: ProjectMemberRow[];
  tasks: ProjectTaskRow[];
  totalHours: number;
  canManage: boolean;
  isAdminOrHr: boolean;
  employees: AssignableEmployee[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [addMemberId, setAddMemberId] = useState("");
  const [isPending, startTransition] = useTransition();

  const memberIds = new Set(members.map((m) => m.employee_id));
  const availableEmployees = employees.filter((e) => !memberIds.has(e.id));

  function handleAddMember() {
    if (!addMemberId) return;
    startTransition(async () => {
      const result = await addProjectMember(project.id, { employee_id: addMemberId });
      if ("error" in result) toast.error(result.error);
      else {
        toast.success("Member added");
        setAddMemberId("");
      }
    });
  }

  function handleRemoveMember(memberId: string) {
    startTransition(async () => {
      const result = await removeProjectMember(project.id, memberId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Member removed");
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl">{project.name}</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant={PROJECT_STATUS_BADGE_VARIANT[project.status]}>
                {PROJECT_STATUS_LABELS[project.status]}
              </Badge>
              <span className="text-sm text-muted-foreground">
                Owner: {project.owner?.full_name ?? project.owner?.email ?? "—"}
              </span>
            </div>
          </div>
          {canManage && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {project.description && <p className="text-muted-foreground">{project.description}</p>}
          <div className="flex gap-6 text-muted-foreground">
            <span>Start: {formatDate(project.start_date)}</span>
            <span>End: {formatDate(project.end_date)}</span>
            <span>Hours logged: {totalHours.toFixed(2)}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Members</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManage && (
            <div className="flex gap-2">
              <Select
                items={Object.fromEntries(availableEmployees.map((e) => [e.id, e.full_name ?? e.email]))}
                value={addMemberId}
                onValueChange={(value) => setAddMemberId(value ?? "")}
              >
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Choose an employee" />
                </SelectTrigger>
                <SelectContent>
                  {availableEmployees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.full_name ?? e.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleAddMember} disabled={!addMemberId || isPending}>
                Add
              </Button>
            </div>
          )}
          {members.length === 0 ? (
            <EmptyState icon={Users} title="No members yet" description="Add people to this project's roster." />
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Added</TableHead>
                    {canManage && <TableHead className="w-10" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">
                        {m.employee?.full_name ?? m.employee?.email ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatTimestamp(m.added_at)}</TableCell>
                      {canManage && (
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => handleRemoveMember(m.id)}
                          >
                            <Trash2 />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title="No tasks tagged"
              description="Tasks tagged to this project from My Tasks or Team Tasks will show up here."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Assignee</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.title}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {t.assignee?.full_name ?? t.assignee?.email ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={TASK_PRIORITY_BADGE_VARIANT[t.priority]}>
                          {TASK_PRIORITY_LABELS[t.priority]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={TASK_STATUS_BADGE_VARIANT[t.status]}>
                          {TASK_STATUS_LABELS[t.status]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ProjectEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        project={project}
        isAdminOrHr={isAdminOrHr}
        employees={employees}
      />
    </div>
  );
}

function ProjectEditDialog({
  open,
  onOpenChange,
  project,
  isAdminOrHr,
  employees,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  isAdminOrHr: boolean;
  employees: AssignableEmployee[];
}) {
  const [isPending, startTransition] = useTransition();

  const employeeItems = Object.fromEntries(employees.map((e) => [e.id, e.full_name ?? e.email]));

  const form = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project.name,
      description: project.description ?? "",
      status: project.status,
      owner_id: project.owner_id ?? "",
      start_date: project.start_date ?? "",
      end_date: project.end_date ?? "",
    },
  });

  function onSubmit(values: ProjectInput) {
    startTransition(async () => {
      const result = await updateProject(project.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Project updated");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit project</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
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
            {isAdminOrHr && (
              <FormField
                control={form.control}
                name="owner_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Owner</FormLabel>
                    <Select items={employeeItems} value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose an owner" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {employees.map((employee) => (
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
            )}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select items={PROJECT_STATUS_LABELS} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="on_hold">On Hold</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End date</FormLabel>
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
                {isPending ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
