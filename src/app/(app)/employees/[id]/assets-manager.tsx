"use client";

import { Laptop } from "lucide-react";
import { useTranslations } from "next-intl";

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
  const t = useTranslations("modules.assets");
  const tc = useTranslations("common");

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("asset")}</TableHead>
            <TableHead>{t("tag")}</TableHead>
            <TableHead>{t("assigned")}</TableHead>
            <TableHead>{t("returned")}</TableHead>
            <TableHead>{tc("status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {assignments.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5}>
                <EmptyState
                  icon={Laptop}
                  title={t("noAssetsAssigned")}
                  description={t("noAssetsAssignedDescription")}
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
                    {a.returned_date ? t("returned") : t("currentlyAssigned")}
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
