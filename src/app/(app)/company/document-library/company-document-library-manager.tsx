"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, MoreHorizontal, Plus } from "lucide-react";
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
import { DOCUMENT_VISIBILITY_LABELS, EXPIRY_WARNING_DAYS, type DocumentVisibility } from "@/lib/types/document";
import {
  COMPANY_DOCUMENT_CATEGORY_LABELS,
  type CompanyDocument,
  type CompanyDocumentCategory,
} from "@/lib/types/company-document";
import { companyDocumentSchema, type CompanyDocumentInput } from "@/lib/validations/company-document";
import type { VariantProps } from "class-variance-authority";

import { createCompanyDocument, deleteCompanyDocument, getCompanyDocumentUrl, updateCompanyDocument } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function expiryBadge(expiryDate: string | null): { variant: BadgeVariant; label: string } | null {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil(
    (new Date(`${expiryDate}T00:00:00`).getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) return { variant: "destructive", label: "Expired" };
  if (diffDays <= EXPIRY_WARNING_DAYS) return { variant: "warning", label: `Expires in ${diffDays}d` };
  return null;
}

export function CompanyDocumentLibraryManager({ documents }: { documents: CompanyDocument[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<CompanyDocument | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<CompanyDocument | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingDoc(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(doc: CompanyDocument) {
    setEditingDoc(doc);
    setFormOpen(true);
  }

  function handleView(documentId: string) {
    startTransition(async () => {
      const result = await getCompanyDocumentUrl(documentId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New document
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>Visibility</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={FileText}
                    title="No company documents yet"
                    description="Store legal, HR, finance, and other company-level documents here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => {
                const badge = expiryBadge(doc.expiry_date);
                return (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">{doc.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {COMPANY_DOCUMENT_CATEGORY_LABELS[doc.category]}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{formatDate(doc.expiry_date)}</span>
                        {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {DOCUMENT_VISIBILITY_LABELS[doc.visibility]}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {doc.file_path && (
                          <Button variant="ghost" size="sm" disabled={isPending} onClick={() => handleView(doc.id)}>
                            View
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(doc)}>Edit</DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onClick={() => setDeletingDoc(doc)}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <DocumentFormDialog
        key={editingDoc?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        document={editingDoc}
      />

      <Dialog open={!!deletingDoc} onOpenChange={(open) => !open && setDeletingDoc(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete document</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingDoc?.name}</strong>? This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingDoc(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingDoc) return;
                  const result = await deleteCompanyDocument(deletingDoc.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Document deleted");
                    setDeletingDoc(null);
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

function DocumentFormDialog({
  open,
  onOpenChange,
  document,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: CompanyDocument | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);

  const form = useForm({
    resolver: zodResolver(companyDocumentSchema),
    defaultValues: {
      name: document?.name ?? "",
      category: document?.category ?? ("other" as CompanyDocumentCategory),
      issued_date: document?.issued_date ?? "",
      expiry_date: document?.expiry_date ?? "",
      issuing_authority: document?.issuing_authority ?? "",
      visibility: document?.visibility ?? ("hr_only" as DocumentVisibility),
      notes: document?.notes ?? "",
    },
  });

  function onSubmit(values: CompanyDocumentInput) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("category", values.category);
      formData.set("issued_date", values.issued_date ?? "");
      formData.set("expiry_date", values.expiry_date ?? "");
      formData.set("issuing_authority", values.issuing_authority ?? "");
      formData.set("visibility", values.visibility);
      formData.set("notes", values.notes ?? "");
      if (file) formData.set("file", file);

      const result = document
        ? await updateCompanyDocument(document.id, formData)
        : await createCompanyDocument(formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(document ? "Document updated" : "Document created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{document ? "Edit document" : "New document"}</DialogTitle>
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
                    <Input placeholder="Business Registration Certificate" {...field} />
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
                      items={COMPANY_DOCUMENT_CATEGORY_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="legal">Legal</SelectItem>
                        <SelectItem value="hr">HR</SelectItem>
                        <SelectItem value="finance">Finance</SelectItem>
                        <SelectItem value="policies">Policies</SelectItem>
                        <SelectItem value="contracts">Contracts</SelectItem>
                        <SelectItem value="insurance">Insurance</SelectItem>
                        <SelectItem value="licenses">Licenses</SelectItem>
                        <SelectItem value="certificates">Certificates</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="visibility"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Visibility</FormLabel>
                    <Select
                      items={DOCUMENT_VISIBILITY_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="hr_only">HR only</SelectItem>
                        <SelectItem value="employee_visible">Visible to employee</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="issuing_authority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Issuing authority (optional)</FormLabel>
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
                name="issued_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issued date (optional)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expiry_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiry date (optional)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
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
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">File (optional)</label>
              <Input
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {document?.file_path && !file && (
                <p className="text-xs text-muted-foreground">A file is already attached.</p>
              )}
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : document ? "Save changes" : "Create document"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
