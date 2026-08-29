"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Boxes, MoreHorizontal, Plus } from "lucide-react";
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
import type { Branch, Department } from "@/lib/types/company";
import type { CompanyPropertyCategory, CompanyPropertyStatus } from "@/lib/types/company-property";
import { companyPropertySchema, type CompanyPropertyInput } from "@/lib/validations/company-property";
import type { VariantProps } from "class-variance-authority";

import type { CompanyPropertyRow } from "./page";
import { createCompanyProperty, deleteCompanyProperty, updateCompanyProperty } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<CompanyPropertyStatus, BadgeVariant> = {
  active: "success",
  in_storage: "secondary",
  under_maintenance: "warning",
  retired: "outline",
};

function formatCost(n: number | null): string {
  return n != null ? `$${n.toFixed(2)}` : "—";
}

export function CompanyPropertyManager({
  property,
  branches,
  departments,
}: {
  property: CompanyPropertyRow[];
  branches: Branch[];
  departments: Department[];
}) {
  const t = useTranslations("modules.company.property");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.companyPropertyCategory");
  const tStatus = useTranslations("statusLabels.companyPropertyStatus");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CompanyPropertyRow | null>(null);
  const [deletingItem, setDeletingItem] = useState<CompanyPropertyRow | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingItem(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(item: CompanyPropertyRow) {
    setEditingItem(item);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newItem")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{t("location")}</TableHead>
              <TableHead>{t("qty")}</TableHead>
              <TableHead>{t("cost")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {property.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={Boxes}
                    title={t("noPropertyTitle")}
                    description={t("noPropertyDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              property.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {tCategory(item.category)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.branches?.name ?? item.departments?.name ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{item.quantity}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatCost(item.purchase_cost)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[item.status]}>
                      {tStatus(item.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(item)}>{tc("edit")}</DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingItem(item)}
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

      <PropertyFormDialog
        key={editingItem?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        item={editingItem}
        branches={branches}
        departments={departments}
      />

      <Dialog open={!!deletingItem} onOpenChange={(open) => !open && setDeletingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteItem")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingItem?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingItem(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingItem) return;
                  const result = await deleteCompanyProperty(deletingItem.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("itemDeleted"));
                    setDeletingItem(null);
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

function PropertyFormDialog({
  open,
  onOpenChange,
  item,
  branches,
  departments,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: CompanyPropertyRow | null;
  branches: Branch[];
  departments: Department[];
}) {
  const t = useTranslations("modules.company.property");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.companyPropertyCategory");
  const tStatus = useTranslations("statusLabels.companyPropertyStatus");
  const [isPending, startTransition] = useTransition();

  const branchItems = { "": t("none"), ...Object.fromEntries(branches.map((b) => [b.id, b.name])) };
  const departmentItems = { "": t("none"), ...Object.fromEntries(departments.map((d) => [d.id, d.name])) };

  const form = useForm({
    resolver: zodResolver(companyPropertySchema),
    defaultValues: {
      name: item?.name ?? "",
      category: item?.category ?? ("office_equipment" as CompanyPropertyCategory),
      description: item?.description ?? "",
      branch_id: item?.branch_id ?? "",
      department_id: item?.department_id ?? "",
      vendor: item?.vendor ?? "",
      quantity: item?.quantity ?? 1,
      purchase_date: item?.purchase_date ?? "",
      purchase_cost: item?.purchase_cost ?? "",
      warranty_expiry_date: item?.warranty_expiry_date ?? "",
      status: item?.status ?? ("active" as CompanyPropertyStatus),
      notes: item?.notes ?? "",
    },
  });

  function onSubmit(values: CompanyPropertyInput) {
    startTransition(async () => {
      const result = item
        ? await updateCompanyProperty(item.id, values)
        : await createCompanyProperty(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(item ? t("itemUpdated") : t("itemCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? t("editItem") : t("newItem")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="max-h-[70vh] space-y-4 overflow-y-auto pr-1"
          >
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
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tc("category")}</FormLabel>
                    <Select
                      items={{
                        office_equipment: tCategory("office_equipment"),
                        furniture: tCategory("furniture"),
                        vehicle: tCategory("vehicle"),
                        computer: tCategory("computer"),
                        software_license: tCategory("software_license"),
                        access_card: tCategory("access_card"),
                        other: tCategory("other"),
                      }}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="office_equipment">{tCategory("office_equipment")}</SelectItem>
                        <SelectItem value="furniture">{tCategory("furniture")}</SelectItem>
                        <SelectItem value="vehicle">{tCategory("vehicle")}</SelectItem>
                        <SelectItem value="computer">{tCategory("computer")}</SelectItem>
                        <SelectItem value="software_license">{tCategory("software_license")}</SelectItem>
                        <SelectItem value="access_card">{tCategory("access_card")}</SelectItem>
                        <SelectItem value="other">{tCategory("other")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("quantity")}</FormLabel>
                    <FormControl>
                      <Input type="number" min="1" step="1" {...field} value={field.value as number} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="branch_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("branchOptional")}</FormLabel>
                    <Select
                      items={branchItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t("none")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="">{t("none")}</SelectItem>
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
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
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("departmentOptional")}</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t("none")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="">{t("none")}</SelectItem>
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
            </div>
            <FormField
              control={form.control}
              name="vendor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("vendorOptional")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="purchase_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("purchaseDateOptional")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="purchase_cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("purchaseCostOptional")}</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="warranty_expiry_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("warrantyExpiryOptional")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("status")}</FormLabel>
                  <Select
                    items={{
                      active: tStatus("active"),
                      in_storage: tStatus("in_storage"),
                      under_maintenance: tStatus("under_maintenance"),
                      retired: tStatus("retired"),
                    }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">{tStatus("active")}</SelectItem>
                      <SelectItem value="in_storage">{tStatus("in_storage")}</SelectItem>
                      <SelectItem value="under_maintenance">{tStatus("under_maintenance")}</SelectItem>
                      <SelectItem value="retired">{tStatus("retired")}</SelectItem>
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
                  <FormLabel>{t("descriptionOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("notesOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : item ? tc("saveChanges") : t("createItem")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
