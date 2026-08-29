"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ListTodo, Trash2, Users } from "lucide-react";
import { useTranslations } from "next-intl";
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
import type { TaskPriority, TaskStatus } from "@/lib/types/task";
import type { Project, ProjectStatus } from "@/lib/types/project";
import { projectSchema, type ProjectInput } from "@/lib/validations/project";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, ProjectMemberRow, ProjectTaskRow } from "./page";
import { addProjectMember, removeProjectMember, updateProject } from "../actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const PROJECT_STATUS_VALUES = ["active", "on_hold", "completed", "archived"] as const;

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
  const t = useTranslations("modules.projects");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.projectStatus");
  const tTaskStatus = useTranslations("statusLabels.taskStatus");
  const tTaskPriority = useTranslations("statusLabels.taskPriority");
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
        toast.success(t("memberAdded"));
        setAddMemberId("");
      }
    });
  }

  function handleRemoveMember(memberId: string) {
    startTransition(async () => {
      const result = await removeProjectMember(project.id, memberId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("memberRemoved"));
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
                {tStatus(project.status)}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {t("ownerLabel", { name: project.owner?.full_name ?? project.owner?.email ?? "—" })}
              </span>
            </div>
          </div>
          {canManage && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              {tc("edit")}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {project.description && <p className="text-muted-foreground">{project.description}</p>}
          <div className="flex gap-6 text-muted-foreground">
            <span>{t("start", { date: formatDate(project.start_date) })}</span>
            <span>{t("end", { date: formatDate(project.end_date) })}</span>
            <span>{t("hoursLogged", { hours: totalHours.toFixed(2) })}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("members")}</CardTitle>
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
                  <SelectValue placeholder={t("chooseEmployee")} />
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
                {t("add")}
              </Button>
            </div>
          )}
          {members.length === 0 ? (
            <EmptyState icon={Users} title={t("noMembersTitle")} description={t("noMembersDescription")} />
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead>{t("added")}</TableHead>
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
          <CardTitle className="text-base">{t("tasks")}</CardTitle>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title={t("noTasksTitle")}
              description={t("noTasksDescription")}
            />
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("title")}</TableHead>
                    <TableHead>{t("assignee")}</TableHead>
                    <TableHead>{t("priority")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell className="font-medium">{task.title}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {task.assignee?.full_name ?? task.assignee?.email ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={TASK_PRIORITY_BADGE_VARIANT[task.priority]}>
                          {tTaskPriority(task.priority)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={TASK_STATUS_BADGE_VARIANT[task.status]}>
                          {tTaskStatus(task.status)}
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
  const t = useTranslations("modules.projects");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.projectStatus");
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
      toast.success(t("projectUpdated"));
      onOpenChange(false);
    });
  }

  const statusItems = Object.fromEntries(
    PROJECT_STATUS_VALUES.map((s) => [s, tStatus(s)]),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("editProject")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("name")}</FormLabel>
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
                  <FormLabel>{t("description")}</FormLabel>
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
                    <FormLabel>{t("owner")}</FormLabel>
                    <Select items={employeeItems} value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t("chooseOwner")} />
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
                  <FormLabel>{t("status")}</FormLabel>
                  <Select items={statusItems} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PROJECT_STATUS_VALUES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {tStatus(value)}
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
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("startDate")}</FormLabel>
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
                    <FormLabel>{t("endDate")}</FormLabel>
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
                {isPending ? tc("saving") : tc("saveChanges")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
