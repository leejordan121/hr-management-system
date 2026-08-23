"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Laptop, MoreHorizontal, Plus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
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
  ASSET_STATUS_LABELS,
  type AssetAssignment,
  type AssetStatus,
  type CompanyAsset,
} from "@/lib/types/asset";
import {
  assetSchema,
  assignAssetSchema,
  returnAssetSchema,
  type AssetInput,
  type AssignAssetInput,
  type ReturnAssetInput,
} from "@/lib/validations/asset";
import type { VariantProps } from "class-variance-authority";

import type { AssetEmployee } from "./page";
import { assignAsset, createAsset, deleteAsset, returnAsset, setAssetStatus, updateAsset } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<AssetStatus, BadgeVariant> = {
  available: "success",
  assigned: "warning",
  under_maintenance: "secondary",
  retired: "outline",
};

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AssetsManager({
  assets,
  employees,
  assignmentsByAssetId,
  currency,
}: {
  assets: CompanyAsset[];
  employees: AssetEmployee[];
  assignmentsByAssetId: Record<string, AssetAssignment[]>;
  currency: string;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<CompanyAsset | null>(null);
  const [viewingAsset, setViewingAsset] = useState<CompanyAsset | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<CompanyAsset | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  const employeeById = new Map(employees.map((e) => [e.id, e.full_name ?? e.email]));
  const formatAmount = useMemo(() => {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency });
    return (amount: number) => formatter.format(amount);
  }, [currency]);

  function currentHolder(assetId: string): string | null {
    const active = (assignmentsByAssetId[assetId] ?? []).find((a) => !a.returned_date);
    return active ? (employeeById.get(active.employee_id) ?? "—") : null;
  }

  function openCreate() {
    setEditingAsset(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New asset
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tag</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Current holder</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Laptop}
                    title="No assets yet"
                    description="Add company property (laptops, phones, access cards...) to start tracking who has what."
                  />
                </TableCell>
              </TableRow>
            ) : (
              assets.map((asset) => (
                <TableRow key={asset.id} className="cursor-pointer" onClick={() => setViewingAsset(asset)}>
                  <TableCell className="font-medium">{asset.asset_tag}</TableCell>
                  <TableCell>{asset.name}</TableCell>
                  <TableCell className="text-muted-foreground">{asset.category ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[asset.status]}>{ASSET_STATUS_LABELS[asset.status]}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{currentHolder(asset.id) ?? "—"}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditingAsset(asset);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onClick={() => setDeletingAsset(asset)}>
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

      <AssetFormDialog
        key={editingAsset?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        asset={editingAsset}
      />

      {viewingAsset && (
        <AssetDetailDialog
          asset={assets.find((a) => a.id === viewingAsset.id) ?? viewingAsset}
          employees={employees}
          employeeById={employeeById}
          assignments={assignmentsByAssetId[viewingAsset.id] ?? []}
          formatAmount={formatAmount}
          onOpenChange={(open) => !open && setViewingAsset(null)}
        />
      )}

      <Dialog open={!!deletingAsset} onOpenChange={(open) => !open && setDeletingAsset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete asset</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingAsset?.name}</strong>? If it has assignment history, deleting will
            fail — retire it instead.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingAsset(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingAsset) return;
                  const result = await deleteAsset(deletingAsset.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Asset deleted");
                    setDeletingAsset(null);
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

function AssetFormDialog({
  open,
  onOpenChange,
  asset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: CompanyAsset | null;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(assetSchema),
    defaultValues: {
      asset_tag: asset?.asset_tag ?? "",
      name: asset?.name ?? "",
      category: asset?.category ?? "",
      serial_number: asset?.serial_number ?? "",
      purchase_date: asset?.purchase_date ?? "",
      purchase_cost: asset?.purchase_cost ?? "",
      notes: asset?.notes ?? "",
    },
  });

  function onSubmit(values: AssetInput) {
    startTransition(async () => {
      const result = asset ? await updateAsset(asset.id, values) : await createAsset(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(asset ? "Asset updated" : "Asset created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{asset ? "Edit asset" : "New asset"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="asset_tag"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Asset tag</FormLabel>
                    <FormControl>
                      <Input placeholder="LAP-001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="MacBook Pro 14&quot;" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <FormControl>
                      <Input placeholder="Laptop, Phone, Vehicle..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="serial_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Serial number</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="purchase_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase date</FormLabel>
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
                    <FormLabel>Purchase cost</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min={0} step="0.01" value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : asset ? "Save changes" : "Create asset"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function AssetDetailDialog({
  asset,
  employees,
  employeeById,
  assignments,
  formatAmount,
  onOpenChange,
}: {
  asset: CompanyAsset;
  employees: AssetEmployee[];
  employeeById: Map<string, string>;
  assignments: AssetAssignment[];
  formatAmount: (n: number) => string;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [assigning, setAssigning] = useState(false);
  const [returning, setReturning] = useState<AssetAssignment | null>(null);

  const activeAssignment = assignments.find((a) => !a.returned_date) ?? null;

  function handleStatusChange(status: Exclude<AssetStatus, "assigned">) {
    startTransition(async () => {
      const result = await setAssetStatus(asset.id, status);
      if ("error" in result) toast.error(result.error);
      else toast.success("Status updated");
    });
  }

  return (
    <>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{asset.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tag</span>
              <span>{asset.asset_tag}</span>
            </div>
            {asset.serial_number && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Serial number</span>
                <span>{asset.serial_number}</span>
              </div>
            )}
            {asset.purchase_cost !== null && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Purchase cost</span>
                <span>{formatAmount(asset.purchase_cost)}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Status</span>
              {asset.status === "assigned" ? (
                <Badge variant="warning">{ASSET_STATUS_LABELS.assigned}</Badge>
              ) : (
                <Select
                  items={{ available: "Available", under_maintenance: "Under maintenance", retired: "Retired" }}
                  value={asset.status}
                  onValueChange={(v) => handleStatusChange(v as Exclude<AssetStatus, "assigned">)}
                >
                  <SelectTrigger className="h-8 w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Available</SelectItem>
                    <SelectItem value="under_maintenance">Under maintenance</SelectItem>
                    <SelectItem value="retired">Retired</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            {activeAssignment ? (
              <Button variant="outline" disabled={isPending} onClick={() => setReturning(activeAssignment)}>
                Return
              </Button>
            ) : (
              <Button disabled={isPending || asset.status === "retired"} onClick={() => setAssigning(true)}>
                Assign
              </Button>
            )}
          </div>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Returned</TableHead>
                  <TableHead>Condition</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                      No assignment history yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  assignments.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{employeeById.get(a.employee_id) ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(a.assigned_date)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {a.returned_date ? formatDate(a.returned_date) : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{a.returned_condition ?? "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {assigning && (
        <AssignAssetDialog
          assetId={asset.id}
          employees={employees}
          onOpenChange={(open) => setAssigning(open)}
        />
      )}

      {returning && (
        <ReturnAssetDialog
          assignmentId={returning.id}
          onOpenChange={(open) => !open && setReturning(null)}
        />
      )}
    </>
  );
}

function AssignAssetDialog({
  assetId,
  employees,
  onOpenChange,
}: {
  assetId: string;
  employees: AssetEmployee[];
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const employeeItems = Object.fromEntries(employees.map((e) => [e.id, e.full_name ?? e.email]));

  const form = useForm({
    resolver: zodResolver(assignAssetSchema),
    defaultValues: {
      employee_id: "",
      assigned_date: new Date().toISOString().slice(0, 10),
      notes: "",
    },
  });

  function onSubmit(values: AssignAssetInput) {
    startTransition(async () => {
      const result = await assignAsset(assetId, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Asset assigned");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign asset</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="employee_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select items={employeeItems} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose an employee" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.full_name ?? e.email}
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
              name="assigned_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assigned date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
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
                {isPending ? "Assigning..." : "Assign"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function ReturnAssetDialog({
  assignmentId,
  onOpenChange,
}: {
  assignmentId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(returnAssetSchema),
    defaultValues: { returned_condition: "" },
  });

  function onSubmit(values: ReturnAssetInput) {
    startTransition(async () => {
      const result = await returnAsset(assignmentId, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Asset returned");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Return asset</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="returned_condition"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Condition on return (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Good, minor scratches..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Returning..." : "Return"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
