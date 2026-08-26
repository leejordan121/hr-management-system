"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, FileText, MoreHorizontal, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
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
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_VISIBILITY_LABELS,
  EXPIRY_WARNING_DAYS,
  type EmployeeDocument,
} from "@/lib/types/document";
import {
  DOCUMENT_TYPE_VALUES,
  DOCUMENT_VISIBILITY_VALUES,
  documentMetadataSchema,
  type DocumentMetadataInput,
} from "@/lib/validations/document";

import {
  deleteDocument,
  getDocumentSignedUrl,
  updateDocumentMetadata,
  uploadDocument,
} from "./documents-actions";

function expiryBadge(expiryDate: string | null) {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${expiryDate}T00:00:00`);
  const diffDays = Math.ceil(
    (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) {
    return <Badge variant="destructive">Expired</Badge>;
  }
  if (diffDays <= EXPIRY_WARNING_DAYS) {
    return <Badge variant="warning">Expires in {diffDays}d</Badge>;
  }
  return null;
}

export function DocumentsManager({
  employeeId,
  documents,
}: {
  employeeId: string;
  documents: EmployeeDocument[];
}) {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<EmployeeDocument | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<EmployeeDocument | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleView(documentId: string) {
    const result = await getDocumentSignedUrl(documentId);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setUploadOpen(true)}>
          <Plus />
          Upload document
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>Visibility</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={FileText}
                    title="No documents uploaded yet"
                    description="Upload contracts, IDs, certificates, and other files for this employee."
                  />
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">
                    {doc.document_name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {DOCUMENT_TYPE_LABELS[doc.document_type]}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">
                        {doc.expiry_date ?? "—"}
                      </span>
                      {expiryBadge(doc.expiry_date)}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {DOCUMENT_VISIBILITY_LABELS[doc.visibility]}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleView(doc.id)}>
                          <Download />
                          View / download
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setEditingDoc(doc)}>
                          Edit details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingDoc(doc)}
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

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        employeeId={employeeId}
      />

      {editingDoc && (
        <EditDocumentDialog
          key={editingDoc.id}
          document={editingDoc}
          employeeId={employeeId}
          onOpenChange={(open) => !open && setEditingDoc(null)}
        />
      )}

      <Dialog
        open={!!deletingDoc}
        onOpenChange={(open) => !open && setDeletingDoc(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete document</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingDoc?.document_name}</strong>? This
            can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingDoc(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingDoc) return;
                  const result = await deleteDocument(
                    deletingDoc.id,
                    employeeId,
                  );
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

function DocumentMetadataFields({
  control,
}: {
  control: ReturnType<typeof useForm<DocumentMetadataInput>>["control"];
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField
        control={control}
        name="document_name"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Document name</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="document_type"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Document type</FormLabel>
            <Select
              items={DOCUMENT_TYPE_LABELS}
              value={field.value}
              onValueChange={field.onChange}
            >
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {DOCUMENT_TYPE_VALUES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {DOCUMENT_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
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
                {DOCUMENT_VISIBILITY_VALUES.map((v) => (
                  <SelectItem key={v} value={v}>
                    {DOCUMENT_VISIBILITY_LABELS[v]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="issued_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Issued date</FormLabel>
            <FormControl>
              <Input type="date" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="expiry_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Expiry date</FormLabel>
            <FormControl>
              <Input type="date" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="issuing_authority"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Issuing authority</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="notes"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Notes</FormLabel>
            <FormControl>
              <Textarea rows={3} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

function UploadDocumentDialog({
  open,
  onOpenChange,
  employeeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const form = useForm({
    resolver: zodResolver(documentMetadataSchema),
    defaultValues: {
      document_name: "",
      document_type: "other" as const,
      issued_date: "",
      expiry_date: "",
      issuing_authority: "",
      visibility: "hr_only" as const,
      notes: "",
    },
  });

  function onSubmit(values: DocumentMetadataInput) {
    if (!selectedFile) {
      toast.error("Choose a file to upload.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("file", selectedFile);
      Object.entries(values).forEach(([key, value]) => {
        formData.set(key, value ?? "");
      });

      const result = await uploadDocument(employeeId, formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Document uploaded");
      form.reset();
      setSelectedFile(null);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">File</label>
              <input
                type="file"
                required
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm"
              />
              <p className="text-xs text-muted-foreground">Up to 10MB</p>
            </div>
            <DocumentMetadataFields control={form.control} />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Uploading..." : "Upload"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function EditDocumentDialog({
  document,
  employeeId,
  onOpenChange,
}: {
  document: EmployeeDocument;
  employeeId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(documentMetadataSchema),
    defaultValues: {
      document_name: document.document_name,
      document_type: document.document_type,
      issued_date: document.issued_date ?? "",
      expiry_date: document.expiry_date ?? "",
      issuing_authority: document.issuing_authority ?? "",
      visibility: document.visibility,
      notes: document.notes ?? "",
    },
  });

  function onSubmit(values: DocumentMetadataInput) {
    startTransition(async () => {
      const result = await updateDocumentMetadata(
        document.id,
        employeeId,
        values,
      );
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Document updated");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit document</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <DocumentMetadataFields control={form.control} />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
