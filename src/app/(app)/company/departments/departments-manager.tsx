"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MoreHorizontal, Network, Plus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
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
import type { Branch, Department } from "@/lib/types/company";
import type { Profile } from "@/lib/supabase/get-profile";
import { formatTimeOfDay, type Shift } from "@/lib/types/shift";
import {
  departmentSchema,
  type DepartmentInput,
} from "@/lib/validations/department";

import { createDepartment, deleteDepartment, updateDepartment } from "./actions";

const NONE = "__none__";

type MinimalProfile = Pick<Profile, "id" | "full_name" | "email">;

export function DepartmentsManager({
  companyId,
  departments,
  branches,
  people,
  shifts,
  canManage,
}: {
  companyId: string;
  departments: Department[];
  branches: Branch[];
  people: MinimalProfile[];
  shifts: Shift[];
  canManage: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deletingDept, setDeletingDept] = useState<Department | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);

  const branchesById = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const departmentsById = useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments],
  );
  const peopleById = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people],
  );
  const shiftsById = useMemo(
    () => new Map(shifts.map((s) => [s.id, s])),
    [shifts],
  );

  function openCreate() {
    setEditingDept(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(dept: Department) {
    setEditingDept(dept);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus />
            New department
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Parent department</TableHead>
              <TableHead>Department head</TableHead>
              <TableHead>Default shift</TableHead>
              {canManage && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManage ? 6 : 5}>
                  <EmptyState
                    icon={Network}
                    title="No departments yet"
                    description={
                      canManage
                        ? "Create your first department to start organizing your org chart."
                        : "Your company hasn't set up any departments yet."
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              departments.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell className="font-medium">
                    {dept.name}
                    {dept.code && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        {dept.code}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dept.branch_id
                      ? (branchesById.get(dept.branch_id)?.name ?? "—")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dept.parent_department_id
                      ? (departmentsById.get(dept.parent_department_id)
                          ?.name ?? "—")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dept.department_head_id
                      ? (peopleById.get(dept.department_head_id)?.full_name ??
                        peopleById.get(dept.department_head_id)?.email ??
                        "—")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dept.default_shift_id
                      ? (() => {
                          const shift = shiftsById.get(dept.default_shift_id);
                          return shift
                            ? `${shift.name} (${formatTimeOfDay(shift.start_time)}–${formatTimeOfDay(shift.end_time)})`
                            : "—";
                        })()
                      : "—"}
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
                          <DropdownMenuItem onClick={() => openEdit(dept)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeletingDept(dept)}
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

      <DepartmentFormDialog
        key={editingDept?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        companyId={companyId}
        department={editingDept}
        branches={branches}
        departments={departments}
        people={people}
        shifts={shifts}
      />

      <Dialog
        open={!!deletingDept}
        onOpenChange={(open) => !open && setDeletingDept(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete department</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingDept?.name}</strong>? Any sub-departments
            keep their place, they just lose this parent link. Employees
            assigned to this department will be unassigned, not deleted.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingDept(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingDept) return;
                  const result = await deleteDepartment(deletingDept.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Department deleted");
                    setDeletingDept(null);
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

function DepartmentFormDialog({
  open,
  onOpenChange,
  companyId,
  department,
  branches,
  departments,
  people,
  shifts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  department: Department | null;
  branches: Branch[];
  departments: Department[];
  people: MinimalProfile[];
  shifts: Shift[];
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: department?.name ?? "",
      code: department?.code ?? "",
      branch_id: department?.branch_id ?? "",
      parent_department_id: department?.parent_department_id ?? "",
      department_head_id: department?.department_head_id ?? "",
      default_shift_id: department?.default_shift_id ?? "",
      description: department?.description ?? "",
    },
  });

  const parentOptions = departments.filter((d) => d.id !== department?.id);

  // Base UI's <Select.Value> needs an explicit value->label map — see
  // employee-directory.tsx for the full explanation.
  const branchItems = useMemo(
    () => ({
      [NONE]: "None",
      ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
    }),
    [branches],
  );
  const parentItems = useMemo(
    () => ({
      [NONE]: "None",
      ...Object.fromEntries(parentOptions.map((d) => [d.id, d.name])),
    }),
    [parentOptions],
  );
  const headItems = useMemo(
    () => ({
      [NONE]: "None",
      ...Object.fromEntries(
        people.map((p) => [p.id, p.full_name ?? p.email]),
      ),
    }),
    [people],
  );
  const shiftItems = useMemo(
    () => ({
      [NONE]: "None",
      ...Object.fromEntries(shifts.map((s) => [s.id, s.name])),
    }),
    [shifts],
  );

  function onSubmit(values: DepartmentInput) {
    startTransition(async () => {
      const result = department
        ? await updateDepartment(department.id, values)
        : await createDepartment(companyId, values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(department ? "Department updated" : "Department created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {department ? "Edit department" : "New department"}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="branch_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Branch</FormLabel>
                    <Select
                      items={branchItems}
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
                        {branches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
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
                name="parent_department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Parent department</FormLabel>
                    <Select
                      items={parentItems}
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
                        {parentOptions.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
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
                name="department_head_id"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Department head</FormLabel>
                    <Select
                      items={headItems}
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
                        {people.map((person) => (
                          <SelectItem key={person.id} value={person.id}>
                            {person.full_name ?? person.email}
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
                name="default_shift_id"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Default shift</FormLabel>
                    <Select
                      items={shiftItems}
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
                        {shifts.map((shift) => (
                          <SelectItem key={shift.id} value={shift.id}>
                            {shift.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Saving..."
                  : department
                    ? "Save changes"
                    : "Create department"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
