"use client";

import { Download, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  EXPIRY_WARNING_DAYS,
  type EmployeeDocument,
} from "@/lib/types/document";

import { getDocumentSignedUrl } from "../employees/[id]/documents-actions";

function expiryBadge(expiryDate: string | null, t: ReturnType<typeof useTranslations>) {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${expiryDate}T00:00:00`);
  const diffDays = Math.ceil(
    (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) {
    return <Badge variant="destructive">{t("expired")}</Badge>;
  }
  if (diffDays <= EXPIRY_WARNING_DAYS) {
    return <Badge variant="warning">{t("expiresIn", { days: diffDays })}</Badge>;
  }
  return null;
}

export function MyDocumentsManager({
  documents,
}: {
  documents: EmployeeDocument[];
}) {
  const t = useTranslations("modules.documents");
  const tc = useTranslations("common");
  const td = useTranslations("statusLabels.documentType");

  async function handleView(documentId: string) {
    const result = await getDocumentSignedUrl(documentId);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc("name")}</TableHead>
            <TableHead>{tc("type")}</TableHead>
            <TableHead>{t("expiry")}</TableHead>
            <TableHead className="w-10" />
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
                <TableCell className="font-medium">
                  {doc.document_name}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {td(doc.document_type)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">
                      {doc.expiry_date ?? "—"}
                    </span>
                    {expiryBadge(doc.expiry_date, t)}
                  </div>
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleView(doc.id)}
                  >
                    <Download />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
