"use client";

import { Download, FileText, Search, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { EXPIRY_WARNING_DAYS, type EmployeeDocument } from "@/lib/types/document";
import { DOCUMENT_TYPE_VALUES } from "@/lib/validations/document";

import { getDocumentSignedUrl } from "../../employees/[id]/documents-actions";

const ALL = "__all__";

type DocumentRow = EmployeeDocument & {
  profiles: { full_name: string | null; email: string } | null;
};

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
    return <Badge variant="warning">{t("expiresInDays", { days: diffDays })}</Badge>;
  }
  return null;
}

// Deliberately no lower bound on diffDays -- an already-expired document
// should still show up under "expiring soon," not disappear from it.
function isExpiringSoon(expiryDate: string | null) {
  if (!expiryDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil(
    (new Date(`${expiryDate}T00:00:00`).getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  return diffDays <= EXPIRY_WARNING_DAYS;
}

export function CompanyDocumentsManager({
  documents,
  initialExpiringOnly,
  initialTypeFilter,
}: {
  documents: DocumentRow[];
  initialExpiringOnly: boolean;
  initialTypeFilter?: string;
}) {
  const t = useTranslations("modules.company.documents");
  const tc = useTranslations("common");
  const tDocType = useTranslations("statusLabels.documentType");
  const tVisibility = useTranslations("statusLabels.documentVisibility");
  const [query, setQuery] = useState("");
  const [expiringOnly, setExpiringOnly] = useState(initialExpiringOnly);
  const [typeFilter, setTypeFilter] = useState(initialTypeFilter || ALL);

  const typeItems = useMemo(
    () => ({
      [ALL]: t("allTypes"),
      ...Object.fromEntries(DOCUMENT_TYPE_VALUES.map((type) => [type, tDocType(type)])),
    }),
    [t, tDocType],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (typeFilter !== ALL && doc.document_type !== typeFilter) return false;
      if (expiringOnly && !isExpiringSoon(doc.expiry_date)) return false;
      if (!q) return true;
      const employeeName = doc.profiles?.full_name ?? doc.profiles?.email ?? "";
      return (
        doc.document_name.toLowerCase().includes(q) ||
        employeeName.toLowerCase().includes(q)
      );
    });
  }, [documents, query, expiringOnly, typeFilter]);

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
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-48">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          items={typeItems}
          value={typeFilter}
          onValueChange={(value) => setTypeFilter(value ?? ALL)}
        >
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allTypes")}</SelectItem>
            {DOCUMENT_TYPE_VALUES.map((type) => (
              <SelectItem key={type} value={type}>
                {tDocType(type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-sm">
          <Checkbox
            checked={expiringOnly}
            onCheckedChange={(checked) => setExpiringOnly(checked === true)}
          />
          {t("expiringSoonOnly")}
        </label>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("document")}</TableHead>
              <TableHead>{tc("type")}</TableHead>
              <TableHead>{t("expiry")}</TableHead>
              <TableHead>{t("visibility")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={documents.length === 0 ? FileText : SearchX}
                    title={documents.length === 0 ? t("noDocumentsTitle") : t("noMatchesTitle")}
                    description={
                      documents.length === 0
                        ? t("noDocumentsDescription")
                        : t("noMatchesDescription")
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">
                    {doc.profiles?.full_name ?? doc.profiles?.email ?? "—"}
                  </TableCell>
                  <TableCell>{doc.document_name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {tDocType(doc.document_type)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">
                        {doc.expiry_date ?? "—"}
                      </span>
                      {expiryBadge(doc.expiry_date, t)}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {tVisibility(doc.visibility)}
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
    </div>
  );
}
