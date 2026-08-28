"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CompanyDocument } from "@/lib/types/company-document";

import { getCompanyDocumentUrl } from "../company/document-library/actions";

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyDocumentLibraryManager({ documents }: { documents: CompanyDocument[] }) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.documentLibrary");
  const tc = useTranslations("common");
  const td = useTranslations("statusLabels.companyDocumentCategory");

  function handleView(documentId: string) {
    startTransition(async () => {
      const result = await getCompanyDocumentUrl(documentId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc("name")}</TableHead>
            <TableHead>{tc("category")}</TableHead>
            <TableHead>{t("expiry")}</TableHead>
            <TableHead className="w-16" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4}>
                <EmptyState
                  icon={FileText}
                  title={t("noDocuments")}
                  description={t("noDocumentsDescription")}
                />
              </TableCell>
            </TableRow>
          ) : (
            documents.map((doc) => (
              <TableRow key={doc.id}>
                <TableCell className="font-medium">{doc.name}</TableCell>
                <TableCell className="text-muted-foreground">
                  {td(doc.category)}
                </TableCell>
                <TableCell className="text-muted-foreground">{formatDate(doc.expiry_date)}</TableCell>
                <TableCell>
                  {doc.file_path && (
                    <Button variant="ghost" size="sm" disabled={isPending} onClick={() => handleView(doc.id)}>
                      {tc("view")}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
