"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Boxes, MoreHorizontal, Plus } from "lucide-react";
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
import {
  COMPANY_PROPERTY_CATEGORY_LABELS,
  COMPANY_PROPERTY_STATUS_LABELS,
  type CompanyPropertyCategory,
  type CompanyPropertyStatus,
} from "@/lib/types/company-property";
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
          New item
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {property.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={Boxes}
                    title="No company property yet"
                    description="Track office equipment, furniture, vehicles, and other company-owned property here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              property.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {COMPANY_PROPERTY_CATEGORY_LABELS[item.category]}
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
                      {COMPANY_PROPERTY_STATUS_LABELS[item.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(item)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingItem(item)}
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
            <DialogTitle>Delete item</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingItem?.name}</strong>? This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingItem(null)} disabled={isPending}>
              Cancel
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
                    toast.success("Item deleted");
                    setDeletingItem(null);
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
  const [isPending, startTransition] = useTransition();

  const branchItems = { "": "None", ...Object.fromEntries(branches.map((b) => [b.id, b.name])) };
  const departmentItems = { "": "None", ...Object.fromEntries(departments.map((d) => [d.id, d.name])) };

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
      toast.success(item ? "Item updated" : "Item created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? "Edit item" : "New item"}</DialogTitle>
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
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Conference room projector" {...field} />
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
                    <FormLabel>Category</FormLabel>
                    <Select
                      items={COMPANY_PROPERTY_CATEGORY_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="office_equipment">Office Equipment</SelectItem>
                        <SelectItem value="furniture">Furniture</SelectItem>
                        <SelectItem value="vehicle">Vehicle</SelectItem>
                        <SelectItem value="computer">Computer</SelectItem>
                        <SelectItem value="software_license">Software License</SelectItem>
                        <SelectItem value="access_card">Access Card</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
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
                    <FormLabel>Quantity</FormLabel>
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
                    <FormLabel>Branch (optional)</FormLabel>
                    <Select
                      items={branchItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="None" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="">None</SelectItem>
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
                    <FormLabel>Department (optional)</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="None" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="">None</SelectItem>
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
                  <FormLabel>Vendor (optional)</FormLabel>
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
                    <FormLabel>Purchase date (optional)</FormLabel>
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
                    <FormLabel>Purchase cost (optional)</FormLabel>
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
                  <FormLabel>Warranty expiry (optional)</FormLabel>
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
                  <FormLabel>Status</FormLabel>
                  <Select
                    items={COMPANY_PROPERTY_STATUS_LABELS}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="in_storage">In Storage</SelectItem>
                      <SelectItem value="under_maintenance">Under Maintenance</SelectItem>
                      <SelectItem value="retired">Retired</SelectItem>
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
                  <FormLabel>Description (optional)</FormLabel>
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
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : item ? "Save changes" : "Create item"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
