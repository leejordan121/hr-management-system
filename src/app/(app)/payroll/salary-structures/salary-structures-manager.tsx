"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Search, SearchX, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SalaryComponent, SalaryStructure, SalaryStructureItem } from "@/lib/types/payroll";
import { salaryStructureSchema, type SalaryStructureInput } from "@/lib/validations/payroll";

import type { PayrollEmployee } from "./page";
import { upsertSalaryStructure } from "./actions";

export function SalaryStructuresManager({
  employees,
  components,
  currentStructureByEmployee,
  itemsByStructureId,
  currency,
}: {
  employees: PayrollEmployee[];
  components: SalaryComponent[];
  currentStructureByEmployee: Record<string, SalaryStructure>;
  itemsByStructureId: Record<string, SalaryStructureItem[]>;
  currency: string;
}) {
  const t = useTranslations("modules.payroll.salaryStructures");
  const tc = useTranslations("common");
  const [editingEmployee, setEditingEmployee] = useState<PayrollEmployee | null>(null);
  const [search, setSearch] = useState("");

  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter(
      (employee) =>
        employee.full_name?.toLowerCase().includes(query) ||
        employee.email.toLowerCase().includes(query) ||
        employee.employee_number?.toLowerCase().includes(query),
    );
  }, [employees, search]);

  return (
    <div className="space-y-4">
      <div className="relative w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={tc("searchEmployeePlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{t("basicSalary")}</TableHead>
              <TableHead>{t("effectiveFrom")}</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  {employees.length === 0 ? (
                    <EmptyState
                      icon={Wallet}
                      title={t("noEmployeesTitle")}
                      description={t("noEmployeesDescription")}
                    />
                  ) : (
                    <EmptyState
                      icon={SearchX}
                      title={tc("noMatchesTitle")}
                      description={tc("noMatchesDescription")}
                    />
                  )}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((employee) => {
                const structure = currentStructureByEmployee[employee.id];
                return (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">
                      {employee.full_name ?? employee.email}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {employee.employee_number ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {structure ? formatAmount(structure.basic_salary) : t("notSet")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {structure
                        ? new Date(`${structure.effective_from}T00:00:00`).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingEmployee(employee)}
                        >
                          <Pencil />
                          {structure ? tc("edit") : t("setSalary")}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {editingEmployee && (
        <SalaryStructureFormDialog
          key={editingEmployee.id}
          employee={editingEmployee}
          components={components}
          structure={currentStructureByEmployee[editingEmployee.id] ?? null}
          items={
            currentStructureByEmployee[editingEmployee.id]
              ? (itemsByStructureId[currentStructureByEmployee[editingEmployee.id].id] ?? [])
              : []
          }
          onOpenChange={(open) => !open && setEditingEmployee(null)}
        />
      )}
    </div>
  );
}

function SalaryStructureFormDialog({
  employee,
  components,
  structure,
  items,
  onOpenChange,
}: {
  employee: PayrollEmployee;
  components: SalaryComponent[];
  structure: SalaryStructure | null;
  items: SalaryStructureItem[];
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("modules.payroll.salaryStructures");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  // Not part of salaryStructureSchema (kept separate from the promotions
  // flow's own call, which already passes its own effective date) -- kept
  // as plain state rather than an RHF field. Defaults to the existing
  // structure's own date when editing one, else the employee's joining
  // date when known, else today -- without this, a structure created a
  // few days into the employee's first pay period silently prorates their
  // very first payslip down from the day the structure was saved, not
  // from when they actually joined.
  const [effectiveFrom, setEffectiveFrom] = useState(
    structure?.effective_from ?? employee.joining_date ?? new Date().toISOString().slice(0, 10),
  );

  // `components` includes inactive ones (the page fetches all of them) --
  // only show this employee a component here if it's still active, or if
  // they already have a saved value against it. A newly-deactivated
  // component must not become pickable for someone who never had it, but
  // it also must not just silently disappear from someone who already
  // does -- their saved value is still being applied in payroll under the
  // hood (deactivating never deletes existing salary_structure_items), so
  // hiding it here would look like data loss even though none occurred.
  const relevantComponents = useMemo(
    () =>
      components.filter(
        (component) =>
          component.is_active || items.some((item) => item.component_id === component.id),
      ),
    [components, items],
  );

  const form = useForm({
    resolver: zodResolver(salaryStructureSchema),
    defaultValues: {
      basic_salary: structure?.basic_salary ?? undefined,
      items: relevantComponents.map((component) => ({
        component_id: component.id,
        value: items.find((item) => item.component_id === component.id)?.value ?? 0,
      })),
    },
  });

  function onSubmit(values: SalaryStructureInput) {
    startTransition(async () => {
      const result = await upsertSalaryStructure(employee.id, values, effectiveFrom, structure?.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("structureSaved"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{employee.full_name ?? employee.email}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="salary-structure-effective-from">{t("effectiveFrom")}</Label>
              <Input
                id="salary-structure-effective-from"
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
              />
            </div>
            <FormField
              control={form.control}
              name="basic_salary"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("basicSalary")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      step={0.01}
                      value={field.value as number}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {relevantComponents.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noComponents")}</p>
            ) : (
              <div className="space-y-3">
                {relevantComponents.map((component, index) => (
                  <FormField
                    key={component.id}
                    control={form.control}
                    name={`items.${index}.value`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {component.name}
                          <span className="text-muted-foreground">
                            {" "}
                            ({component.component_type === "earning" ? t("earning") : t("deduction")},{" "}
                            {component.calculation_type === "fixed"
                              ? t("fixedAmount")
                              : t("percentOfBasic")}
                            {!component.is_active && `, ${t("inactiveComponent")}`})
                          </span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            step={0.01}
                            value={field.value as number}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            )}

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : tc("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
