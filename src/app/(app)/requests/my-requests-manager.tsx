"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Inbox, Pencil, Plus, Send, Trash2, Undo2 } from "lucide-react";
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
  EMPLOYEE_REQUEST_STATUS_LABELS,
  EMPLOYEE_REQUEST_TYPE_LABELS,
  type EmployeeRequest,
  type EmployeeRequestStatus,
} from "@/lib/types/employee-request";
import { employeeRequestSchema, type EmployeeRequestInput } from "@/lib/validations/employee-request";
import type { VariantProps } from "class-variance-authority";

import { deleteEmployeeRequest, saveEmployeeRequest, submitEmployeeRequest, withdrawEmployeeRequest } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<EmployeeRequestStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function formatDateTime(d: string): string {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function MyRequestsManager({ requests }: { requests: EmployeeRequest[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<EmployeeRequest | null>(null);
  const [deletingRequest, setDeletingRequest] = useState<EmployeeRequest | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingRequest(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(request: EmployeeRequest) {
    setEditingRequest(request);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New request
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Inbox}
                    title="No requests yet"
                    description="ID card reissues, letters, equipment requests, and more — submit one to get started."
                  />
                </TableCell>
              </TableRow>
            ) : (
              requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="text-muted-foreground">
                    {EMPLOYEE_REQUEST_TYPE_LABELS[request.request_type]}
                  </TableCell>
                  <TableCell className="font-medium">{request.title}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(request.created_at)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[request.status]}>
                      {EMPLOYEE_REQUEST_STATUS_LABELS[request.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {request.status === "draft" && (
                        <>
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(request)}>
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await submitEmployeeRequest(request.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success("Request submitted");
                              })
                            }
                          >
                            <Send />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => setDeletingRequest(request)}>
                            <Trash2 className="text-destructive" />
                          </Button>
                        </>
                      )}
                      {request.status === "submitted" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await withdrawEmployeeRequest(request.id);
                              if ("error" in result) toast.error(result.error);
                              else toast.success("Request withdrawn to draft");
                            })
                          }
                        >
                          <Undo2 />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <RequestFormDialog
        key={editingRequest?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        request={editingRequest}
      />

      <Dialog open={!!deletingRequest} onOpenChange={(open) => !open && setDeletingRequest(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete request</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Delete this draft request? This can&apos;t be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRequest(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingRequest) return;
                  const result = await deleteEmployeeRequest(deletingRequest.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Request deleted");
                    setDeletingRequest(null);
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

function RequestFormDialog({
  open,
  onOpenChange,
  request,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: EmployeeRequest | null;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(employeeRequestSchema),
    defaultValues: {
      request_type: request?.request_type ?? "other",
      title: request?.title ?? "",
      description: request?.description ?? "",
    },
  });

  function submitForm(values: EmployeeRequestInput, submit: boolean) {
    startTransition(async () => {
      const result = await saveEmployeeRequest(request?.id ?? null, values, submit);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(submit ? "Request submitted" : "Draft saved");
      form.reset();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{request ? "Edit request" : "New request"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4">
            <FormField
              control={form.control}
              name="request_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select items={EMPLOYEE_REQUEST_TYPE_LABELS} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(EMPLOYEE_REQUEST_TYPE_LABELS).map(([value, label]) => (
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
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Reissue my ID card" {...field} />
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
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={4} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, false))}
              >
                Save as draft
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, true))}
              >
                {isPending ? "Saving..." : "Save & submit"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
