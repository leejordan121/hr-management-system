"use client";

import { Laptop } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AssetAssignment, CompanyAsset } from "@/lib/types/asset";

export type EmployeeAssetRow = AssetAssignment & { company_assets: CompanyAsset | null };

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AssetsManager({ assignments }: { assignments: EmployeeAssetRow[] }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Asset</TableHead>
            <TableHead>Tag</TableHead>
            <TableHead>Assigned</TableHead>
            <TableHead>Returned</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {assignments.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5}>
                <EmptyState
                  icon={Laptop}
                  title="No assets assigned"
                  description="Company property assigned to this employee will show up here."
                />
              </TableCell>
            </TableRow>
          ) : (
            assignments.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.company_assets?.name ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{a.company_assets?.asset_tag ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{formatDate(a.assigned_date)}</TableCell>
                <TableCell className="text-muted-foreground">
                  {a.returned_date ? formatDate(a.returned_date) : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={a.returned_date ? "outline" : "warning"}>
                    {a.returned_date ? "Returned" : "Currently assigned"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
