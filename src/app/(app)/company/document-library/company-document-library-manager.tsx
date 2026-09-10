"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, MoreHorizontal, Plus } from "lucide-react";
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
import { MAX_DOCUMENT_FILE_SIZE_BYTES } from "@/lib/documents/file-size";
import { EXPIRY_WARNING_DAYS, type DocumentVisibility } from "@/lib/types/document";
import type { CompanyDocument, CompanyDocumentCategory } from "@/lib/types/company-document";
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

function expiryBadge(
  expiryDate: string | null,
  t: ReturnType<typeof useTranslations>,
): { variant: BadgeVariant; label: string } | null {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil(
    (new Date(`${expiryDate}T00:00:00`).getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) return { variant: "destructive", label: t("expired") };
  if (diffDays <= EXPIRY_WARNING_DAYS) return { variant: "warning", label: t("expiresInDays", { days: diffDays }) };
  return null;
}

export function CompanyDocumentLibraryManager({ documents }: { documents: CompanyDocument[] }) {
  const t = useTranslations("modules.company.documentLibrary");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.companyDocumentCategory");
  const tVisibility = useTranslations("statusLabels.documentVisibility");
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
          {t("newDocument")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{t("expiry")}</TableHead>
              <TableHead>{t("visibility")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={FileText}
                    title={t("noDocumentsTitle")}
                    description={t("noDocumentsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => {
                const badge = expiryBadge(doc.expiry_date, t);
                return (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">{doc.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {tCategory(doc.category)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{formatDate(doc.expiry_date)}</span>
                        {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {tVisibility(doc.visibility)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {doc.file_path && (
                          <Button variant="ghost" size="sm" disabled={isPending} onClick={() => handleView(doc.id)}>
                            {t("view")}
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(doc)}>{tc("edit")}</DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onClick={() => setDeletingDoc(doc)}>
                              {tc("delete")}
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
            <DialogTitle>{t("deleteDocument")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingDoc?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingDoc(null)} disabled={isPending}>
              {tc("cancel")}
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
                    toast.success(t("documentDeleted"));
                    setDeletingDoc(null);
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

function DocumentFormDialog({
  open,
  onOpenChange,
  document,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: CompanyDocument | null;
}) {
  const t = useTranslations("modules.company.documentLibrary");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.companyDocumentCategory");
  const tVisibility = useTranslations("statusLabels.documentVisibility");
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
    if (file && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      toast.error(t("fileTooLarge"));
      return;
    }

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
      toast.success(document ? t("documentUpdated") : t("documentCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{document ? t("editDocument") : t("newDocument")}</DialogTitle>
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
                        legal: tCategory("legal"),
                        hr: tCategory("hr"),
                        finance: tCategory("finance"),
                        policies: tCategory("policies"),
                        contracts: tCategory("contracts"),
                        insurance: tCategory("insurance"),
                        licenses: tCategory("licenses"),
                        certificates: tCategory("certificates"),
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
                        <SelectItem value="legal">{tCategory("legal")}</SelectItem>
                        <SelectItem value="hr">{tCategory("hr")}</SelectItem>
                        <SelectItem value="finance">{tCategory("finance")}</SelectItem>
                        <SelectItem value="policies">{tCategory("policies")}</SelectItem>
                        <SelectItem value="contracts">{tCategory("contracts")}</SelectItem>
                        <SelectItem value="insurance">{tCategory("insurance")}</SelectItem>
                        <SelectItem value="licenses">{tCategory("licenses")}</SelectItem>
                        <SelectItem value="certificates">{tCategory("certificates")}</SelectItem>
                        <SelectItem value="other">{tCategory("other")}</SelectItem>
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
                    <FormLabel>{t("visibility")}</FormLabel>
                    <Select
                      items={{ hr_only: tVisibility("hr_only"), employee_visible: tVisibility("employee_visible") }}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="hr_only">{tVisibility("hr_only")}</SelectItem>
                        <SelectItem value="employee_visible">{tVisibility("employee_visible")}</SelectItem>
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
                  <FormLabel>{t("issuingAuthorityOptional")}</FormLabel>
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
                    <FormLabel>{t("issuedDateOptional")}</FormLabel>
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
                    <FormLabel>{t("expiryDateOptional")}</FormLabel>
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
                  <FormLabel>{t("notesOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("fileOptional")}</label>
              <Input
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => {
                  const selected = e.target.files?.[0] ?? null;
                  if (selected && selected.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
                    toast.error(t("fileTooLarge"));
                    e.target.value = "";
                    setFile(null);
                    return;
                  }
                  setFile(selected);
                }}
              />
              {document?.file_path && !file && (
                <p className="text-xs text-muted-foreground">{t("fileAlreadyAttached")}</p>
              )}
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : document ? tc("saveChanges") : t("createDocument")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
