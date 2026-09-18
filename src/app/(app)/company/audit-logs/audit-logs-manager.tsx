"use client";

import { Activity, Search, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import type { AuditAction, AuditLog, AuditLogTable } from "@/lib/types/audit-log";

const ALL = "__all__";

export type AuditLogRow = {
  log: AuditLog;
  summary: string;
};

const WINDOW_VALUES = ["7", "30", "90"] as const;

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AuditLogsManager({
  rows,
  windowDays,
}: {
  rows: AuditLogRow[];
  windowDays: number;
}) {
  const t = useTranslations("modules.company.auditLogs");
  const tTable = useTranslations("statusLabels.auditLogTable");
  const tAction = useTranslations("statusLabels.auditAction");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tableFilter, setTableFilter] = useState(ALL);
  const [actionFilter, setActionFilter] = useState(ALL);
  const [viewing, setViewing] = useState<AuditLog | null>(null);

  const tablesPresent = useMemo(
    () => [...new Set(rows.map((r) => r.log.table_name))].sort(),
    [rows],
  );

  const tableItems = useMemo(() => {
    const items: Record<string, string> = { [ALL]: t("allTypes") };
    for (const tbl of tablesPresent) {
      // A missing translation key here doesn't return null/undefined --
      // next-intl falls back to the raw key PATH itself (e.g.
      // "statusLabels.auditLogTable.company_subscriptions"), which is
      // always truthy, so a plain `?? tbl` fallback never actually fires
      // (found live: company_subscriptions is a real, frequently-audit-
      // logged table from Module 44 that was never added here). `.has()`
      // is the only reliable way to fall back to the raw table name for
      // whatever the NEXT not-yet-translated table turns out to be.
      items[tbl] = tTable.has(tbl as AuditLogTable) ? tTable(tbl as AuditLogTable) : tbl;
    }
    return items;
  }, [tablesPresent, t, tTable]);

  const windowItems = useMemo(
    () => Object.fromEntries(WINDOW_VALUES.map((v) => [v, t(`windowOptions.${v}`)])),
    [t],
  );

  const actionItems = useMemo(
    () => ({
      [ALL]: t("allActions"),
      insert: tAction("insert"),
      update: tAction("update"),
      delete: tAction("delete"),
    }),
    [t, tAction],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ log, summary }) => {
      if (tableFilter !== ALL && log.table_name !== tableFilter) return false;
      if (actionFilter !== ALL && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.actor_name.toLowerCase().includes(q) ||
        summary.toLowerCase().includes(q)
      );
    });
  }, [rows, query, tableFilter, actionFilter]);

  function actionBadgeVariant(action: AuditAction) {
    if (action === "insert") return "success" as const;
    if (action === "delete") return "destructive" as const;
    return "warning" as const;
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
          items={tableItems}
          value={tableFilter}
          onValueChange={(value) => setTableFilter(value ?? ALL)}
        >
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(tableItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={actionItems}
          value={actionFilter}
          onValueChange={(value) => setActionFilter(value ?? ALL)}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allActions")}</SelectItem>
            {(["insert", "update", "delete"] as const).map((value) => (
              <SelectItem key={value} value={value}>
                {tAction(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={windowItems}
          value={String(windowDays)}
          onValueChange={(value) => router.push(`/company/audit-logs?days=${value}`)}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WINDOW_VALUES.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`windowOptions.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("when")}</TableHead>
              <TableHead>{t("actor")}</TableHead>
              <TableHead>{t("activity")}</TableHead>
              <TableHead>{t("type")}</TableHead>
              <TableHead>{t("action")}</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={rows.length === 0 ? Activity : SearchX}
                    title={rows.length === 0 ? t("noActivityTitle") : t("noMatchesTitle")}
                    description={
                      rows.length === 0
                        ? t("noActivityDescription")
                        : t("noMatchesDescription")
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              filtered.map(({ log, summary }) => (
                <TableRow key={log.id} className="cursor-pointer" onClick={() => setViewing(log)}>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {formatTimestamp(log.created_at)}
                  </TableCell>
                  <TableCell className="font-medium whitespace-nowrap">{log.actor_name}</TableCell>
                  <TableCell className="text-muted-foreground">{summary}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {tTable.has(log.table_name as AuditLogTable)
                        ? tTable(log.table_name as AuditLogTable)
                        : log.table_name}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={actionBadgeVariant(log.action)}>
                      {tAction(log.action)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{t("details")}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {viewing && (
        <Dialog open onOpenChange={(open) => !open && setViewing(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {tAction(viewing.action)}{" "}
                {(tTable.has(viewing.table_name as AuditLogTable)
                  ? tTable(viewing.table_name as AuditLogTable)
                  : viewing.table_name
                ).toLowerCase()}
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {viewing.actor_name} · {formatTimestamp(viewing.created_at)}
            </p>
            <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(viewing.diff, null, 2)}
            </pre>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
