"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Briefcase, MoreHorizontal, Plus } from "lucide-react";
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
import type { Department } from "@/lib/types/company";
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/types/employee";
import type { JobPosition } from "@/lib/types/recruitment";
import { jobPositionSchema, type JobPositionInput } from "@/lib/validations/recruitment";

import type { ManagerOption } from "./page";
import { createJobPosition, deleteJobPosition, updateJobPosition } from "./actions";

const NONE = "__none__";

function formatSalaryRange(min: number | null, max: number | null): string {
  if (min === null && max === null) return "—";
  const fmt = (n: number) => `$${n.toLocaleString()}`;
  if (min !== null && max !== null) return `${fmt(min)} – ${fmt(max)}`;
  return fmt(min ?? max ?? 0);
}

export function PositionsManager({
  positions,
  departments,
  managers,
}: {
  positions: JobPosition[];
  departments: Department[];
  managers: ManagerOption[];
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<JobPosition | null>(null);
  const [deletingPosition, setDeletingPosition] = useState<JobPosition | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  const departmentById = new Map(departments.map((d) => [d.id, d.name]));

  function openCreate() {
    setEditingPosition(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(position: JobPosition) {
    setEditingPosition(position);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New position
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Salary range</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {positions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Briefcase}
                    title="No job positions yet"
                    description="Post a position to start accepting candidates."
                  />
                </TableCell>
              </TableRow>
            ) : (
              positions.map((position) => (
                <TableRow key={position.id}>
                  <TableCell className="font-medium">{position.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {position.department_id ? (departmentById.get(position.department_id) ?? "—") : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{position.location ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatSalaryRange(position.salary_range_min, position.salary_range_max)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={position.is_active ? "success" : "outline"}>
                      {position.is_active ? "Open" : "Closed"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(position)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingPosition(position)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PositionFormDialog
        key={editingPosition?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        position={editingPosition}
        departments={departments}
        managers={managers}
      />

      <Dialog open={!!deletingPosition} onOpenChange={(open) => !open && setDeletingPosition(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete position</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingPosition?.title}</strong>? If it has candidates on record,
            deleting will fail — deactivate it instead.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingPosition(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingPosition) return;
                  const result = await deleteJobPosition(deletingPosition.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Position deleted");
                    setDeletingPosition(null);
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

function PositionFormDialog({
  open,
  onOpenChange,
  position,
  departments,
  managers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  position: JobPosition | null;
  departments: Department[];
  managers: ManagerOption[];
}) {
  const [isPending, startTransition] = useTransition();

  const departmentItems = Object.fromEntries([
    [NONE, "None"],
    ...departments.map((d) => [d.id, d.name]),
  ]);
  const managerItems = Object.fromEntries([
    [NONE, "None"],
    ...managers.map((m) => [m.id, m.full_name ?? m.email]),
  ]);
  const employmentTypeItems = Object.fromEntries([[NONE, "None"], ...Object.entries(EMPLOYMENT_TYPE_LABELS)]);

  const form = useForm({
    resolver: zodResolver(jobPositionSchema),
    defaultValues: {
      title: position?.title ?? "",
      department_id: position?.department_id ?? "",
      location: position?.location ?? "",
      employment_type: position?.employment_type ?? "",
      salary_range_min: position?.salary_range_min ?? "",
      salary_range_max: position?.salary_range_max ?? "",
      description: position?.description ?? "",
      requirements: position?.requirements ?? "",
      skills: position?.skills ?? "",
      hiring_manager_id: position?.hiring_manager_id ?? "",
      is_active: position?.is_active ?? true,
    },
  });

  function onSubmit(values: JobPositionInput) {
    startTransition(async () => {
      const result = position
        ? await updateJobPosition(position.id, values)
        : await createJobPosition(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(position ? "Position updated" : "Position created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{position ? "Edit position" : "New position"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Senior Developer" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        {departments.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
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
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location</FormLabel>
                    <FormControl>
                      <Input placeholder="Remote" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="employment_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employment type</FormLabel>
                    <Select
                      items={employmentTypeItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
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
                name="salary_range_min"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Salary min</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min={0} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="salary_range_max"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Salary max</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min={0} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="hiring_manager_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hiring manager</FormLabel>
                  <Select
                    items={managerItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>None</SelectItem>
                      {managers.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.full_name ?? m.email}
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
            <FormField
              control={form.control}
              name="requirements"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Requirements</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="skills"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Skills</FormLabel>
                  <FormControl>
                    <Input placeholder="React, Node.js, SQL" {...field} />
                  </FormControl>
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
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="font-normal">Open (accepting candidates)</FormLabel>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : position ? "Save changes" : "Create position"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
