"use client";

import { Activity, Search, SearchX } from "lucide-react";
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
import {
  AUDIT_ACTION_LABELS,
  AUDIT_LOG_TABLE_LABELS,
  type AuditAction,
  type AuditLog,
  type AuditLogTable,
} from "@/lib/types/audit-log";

const ALL = "__all__";

export type AuditLogRow = {
  log: AuditLog;
  summary: string;
};

const WINDOW_OPTIONS: Record<string, string> = {
  "7": "Last 7 days",
  "30": "Last 30 days",
  "90": "Last 90 days",
};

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
    const items: Record<string, string> = { [ALL]: "All types" };
    for (const t of tablesPresent) items[t] = AUDIT_LOG_TABLE_LABELS[t] ?? t;
    return items;
  }, [tablesPresent]);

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
            placeholder="Search actor or activity..."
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
          items={{ [ALL]: "All actions", ...AUDIT_ACTION_LABELS }}
          value={actionFilter}
          onValueChange={(value) => setActionFilter(value ?? ALL)}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All actions</SelectItem>
            {Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={WINDOW_OPTIONS}
          value={String(windowDays)}
          onValueChange={(value) => router.push(`/company/audit-logs?days=${value}`)}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(WINDOW_OPTIONS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Activity</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Action</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={rows.length === 0 ? Activity : SearchX}
                    title={rows.length === 0 ? "No activity yet" : "No matches"}
                    description={
                      rows.length === 0
                        ? "Administrative changes across the company show up here."
                        : "Try a different search term, filter, or time window."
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
                      {AUDIT_LOG_TABLE_LABELS[log.table_name as AuditLogTable] ?? log.table_name}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={actionBadgeVariant(log.action)}>
                      {AUDIT_ACTION_LABELS[log.action]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">Details</TableCell>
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
                {AUDIT_ACTION_LABELS[viewing.action]} {AUDIT_LOG_TABLE_LABELS[viewing.table_name as AuditLogTable]?.toLowerCase() ?? viewing.table_name}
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
