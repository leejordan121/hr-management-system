"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Coins, MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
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
import type { SalaryComponent } from "@/lib/types/payroll";
import {
  salaryComponentSchema,
  type SalaryComponentInput,
} from "@/lib/validations/payroll";

import {
  createSalaryComponent,
  deleteSalaryComponent,
  updateSalaryComponent,
} from "./actions";

export function SalaryComponentsManager({
  components,
}: {
  components: SalaryComponent[];
}) {
  const t = useTranslations("modules.company.salaryComponents");
  const tc = useTranslations("common");
  const tType = useTranslations("modules.payroll.salaryStructures");
  const [formOpen, setFormOpen] = useState(false);
  const [editingComponent, setEditingComponent] = useState<SalaryComponent | null>(null);
  const [deletingComponent, setDeletingComponent] = useState<SalaryComponent | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts instead of
  // reusing the same "new" key from a previous creation this session.
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingComponent(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(component: SalaryComponent) {
    setEditingComponent(component);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newComponent")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{tc("type")}</TableHead>
              <TableHead>{t("calculation")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {components.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Coins}
                    title={t("noComponentsTitle")}
                    description={t("noComponentsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              components.map((component) => (
                <TableRow key={component.id}>
                  <TableCell className="font-medium">{component.name}</TableCell>
                  <TableCell>
                    <Badge variant={component.component_type === "earning" ? "success" : "outline"}>
                      {tType(component.component_type)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {component.calculation_type === "fixed" ? tType("fixedAmount") : tType("percentOfBasic")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={component.is_active ? "success" : "outline"}>
                      {component.is_active ? tc("active") : tc("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(component)}>
                          {tc("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingComponent(component)}
                        >
                          {tc("delete")}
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

      <ComponentFormDialog
        key={editingComponent?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        component={editingComponent}
      />

      <Dialog
        open={!!deletingComponent}
        onOpenChange={(open) => !open && setDeletingComponent(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteComponent")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingComponent?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingComponent(null)}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingComponent) return;
                  const result = await deleteSalaryComponent(deletingComponent.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("componentDeleted"));
                    setDeletingComponent(null);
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

function ComponentFormDialog({
  open,
  onOpenChange,
  component,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  component: SalaryComponent | null;
}) {
  const t = useTranslations("modules.company.salaryComponents");
  const tc = useTranslations("common");
  const tType = useTranslations("modules.payroll.salaryStructures");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(salaryComponentSchema),
    defaultValues: {
      name: component?.name ?? "",
      component_type: component?.component_type ?? "earning",
      calculation_type: component?.calculation_type ?? "fixed",
      is_active: component?.is_active ?? true,
    },
  });

  function onSubmit(values: SalaryComponentInput) {
    startTransition(async () => {
      const result = component
        ? await updateSalaryComponent(component.id, values)
        : await createSalaryComponent(values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(component ? t("componentUpdated") : t("componentCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{component ? t("editComponent") : t("newComponent")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("name")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="component_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("type")}</FormLabel>
                  <Select
                    items={{ earning: tType("earning"), deduction: tType("deduction") }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="earning">{tType("earning")}</SelectItem>
                      <SelectItem value="deduction">{tType("deduction")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="calculation_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("calculation")}</FormLabel>
                  <Select
                    items={{ fixed: tType("fixedAmount"), percent_of_basic: tType("percentOfBasic") }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="fixed">{tType("fixedAmount")}</SelectItem>
                      <SelectItem value="percent_of_basic">{tType("percentOfBasic")}</SelectItem>
                    </SelectContent>
                  </Select>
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
                  <FormLabel className="font-normal">{tc("active")}</FormLabel>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : component ? tc("saveChanges") : t("createComponent")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
