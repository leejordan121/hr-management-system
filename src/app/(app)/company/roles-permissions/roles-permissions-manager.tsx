"use client";

import { Info, Search, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { EmptyState } from "@/components/empty-state";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PERMISSION_MATRIX, type RoleAccess } from "@/lib/permissions/matrix";

function AccessList({ access }: { access: RoleAccess }) {
  return (
    <ul className="list-disc space-y-1 pl-4 text-xs">
      {access.items.map((item) => (
        <li key={item} className="text-muted-foreground">
          {item}
        </li>
      ))}
    </ul>
  );
}

export function RolesPermissionsManager() {
  const t = useTranslations("modules.company.rolesPermissions");
  const [query, setQuery] = useState("");

  const ROLES = [
    { name: t("superAdminName"), description: t("superAdminDescription") },
    { name: t("companyAdminName"), description: t("companyAdminDescription") },
    { name: t("hrName"), description: t("hrDescription") },
    { name: t("managerName"), description: t("managerDescription") },
    { name: t("employeeName"), description: t("employeeDescription") },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PERMISSION_MATRIX;
    return PERMISSION_MATRIX.filter((row) => row.module.toLowerCase().includes(q));
  }, [query]);

  return (
    <div className="space-y-4">
      <Alert>
        <Info />
        <AlertTitle>{t("readOnlyTitle")}</AlertTitle>
        <AlertDescription>{t("readOnlyDescription")}</AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {ROLES.map((role) => (
          <div key={role.name} className="rounded-xl border bg-card p-3 shadow-sm">
            <p className="text-sm font-medium text-foreground">{role.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>
          </div>
        ))}
      </div>

      <Alert variant="destructive">
        <Info />
        <AlertTitle>{t("adminVsHrTitle")}</AlertTitle>
        <AlertDescription>{t("adminVsHrDescription")}</AlertDescription>
      </Alert>

      <div className="relative max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={t("searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-40">{t("module")}</TableHead>
              <TableHead className="w-1/5">{t("superAdminName")}</TableHead>
              <TableHead className="w-1/4">{t("companyAdminName")} / {t("hrName")}</TableHead>
              <TableHead className="w-1/4">{t("managerName")}</TableHead>
              <TableHead className="w-1/4">{t("employeeName")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState icon={SearchX} title={t("noMatchesTitle")} description={t("noMatchesDescription")} />
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.module}>
                  <TableCell className="align-top font-medium">{row.module}</TableCell>
                  <TableCell className="align-top">
                    <AccessList access={row.superAdmin} />
                  </TableCell>
                  <TableCell className="align-top">
                    <AccessList access={row.adminHr} />
                  </TableCell>
                  <TableCell className="align-top">
                    <AccessList access={row.manager} />
                  </TableCell>
                  <TableCell className="align-top">
                    <AccessList access={row.employee} />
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
