"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FolderKanban, MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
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
import type { ProjectStatus } from "@/lib/types/project";
import { projectSchema, type ProjectInput } from "@/lib/validations/project";
import type { VariantProps } from "class-variance-authority";

import type { AssignableEmployee, ProjectRow } from "./page";
import { createProject, updateProject } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<ProjectStatus, BadgeVariant> = {
  active: "success",
  on_hold: "warning",
  completed: "secondary",
  archived: "outline",
};

const PROJECT_STATUS_VALUES = ["active", "on_hold", "completed", "archived"] as const;

export function ProjectsManager({
  projects,
  selfId,
  isAdminOrHr,
  employees,
}: {
  projects: ProjectRow[];
  selfId: string;
  isAdminOrHr: boolean;
  employees: AssignableEmployee[];
}) {
  const t = useTranslations("modules.projects");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.projectStatus");
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRow | null>(null);
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingProject(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(project: ProjectRow) {
    setEditingProject(project);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newProject")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("owner")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("members")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={FolderKanban}
                    title={t("noProjectsTitle")}
                    description={t("noProjectsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              projects.map((project) => {
                const canManage = isAdminOrHr || project.owner_id === selfId;
                return (
                  <TableRow key={project.id}>
                    <TableCell className="font-medium">
                      <Link href={`/projects/${project.id}`} className="hover:underline">
                        {project.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {project.owner?.full_name ?? project.owner?.email ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[project.status]}>
                        {tStatus(project.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{project.member_count}</TableCell>
                    <TableCell>
                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(project)}>{tc("edit")}</DropdownMenuItem>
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

      <ProjectFormDialog
        key={editingProject?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        project={editingProject}
        isAdminOrHr={isAdminOrHr}
        employees={employees}
      />
    </div>
  );
}

function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  isAdminOrHr,
  employees,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: ProjectRow | null;
  isAdminOrHr: boolean;
  employees: AssignableEmployee[];
}) {
  const t = useTranslations("modules.projects");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.projectStatus");
  const [isPending, startTransition] = useTransition();

  const employeeItems = Object.fromEntries(
    employees.map((e) => [e.id, e.full_name ?? e.email]),
  );

  const form = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project?.name ?? "",
      description: project?.description ?? "",
      status: project?.status ?? "active",
      owner_id: project?.owner_id ?? "",
      start_date: project?.start_date ?? "",
      end_date: project?.end_date ?? "",
    },
  });

  function onSubmit(values: ProjectInput) {
    startTransition(async () => {
      const result = project
        ? await updateProject(project.id, values)
        : await createProject(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(project ? t("projectUpdated") : t("projectCreated"));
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
          <DialogTitle>{project ? t("editProject") : t("newProjectTitle")}</DialogTitle>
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
                    <Input placeholder={t("namePlaceholder")} {...field} />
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
                    <FormLabel>{t("ownerOptional")}</FormLabel>
                    <Select
                      items={employeeItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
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
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("status")}</FormLabel>
                    <Select
                      items={statusItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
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
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("startDateOptional")}</FormLabel>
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
                    <FormLabel>{t("endDateOptional")}</FormLabel>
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
                {isPending ? tc("saving") : project ? tc("saveChanges") : t("createProject")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
