"use client";

import { Info, Search, SearchX } from "lucide-react";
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

const ROLES = [
  { name: "Super Admin", description: "Platform owner. Operates across every company." },
  { name: "Company Admin", description: "Full control of one company, including its profile." },
  { name: "HR", description: "Same day-to-day access as Company Admin, except the company profile itself is read-only." },
  { name: "Manager", description: "Elevated access limited to their own direct reports, in the modules that support it." },
  { name: "Employee", description: "Self-service access to their own records." },
];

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
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PERMISSION_MATRIX;
    return PERMISSION_MATRIX.filter((row) => row.module.toLowerCase().includes(q));
  }, [query]);

  return (
    <div className="space-y-4">
      <Alert>
        <Info />
        <AlertTitle>This page is read-only</AlertTitle>
        <AlertDescription>
          Roles and what they can do are fixed by the system&apos;s database security rules, not configured here. This
          page exists to make that enforcement legible, not to let you change it.
        </AlertDescription>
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
        <AlertTitle>Company Admin vs. HR</AlertTitle>
        <AlertDescription>
          These two roles have identical database access everywhere except one place: only Company Admin can edit the
          company profile (name, tax details, currency, timezone) -- HR has view-only access there. Note also that
          changing an employee&apos;s role is hidden from HR in this app&apos;s interface, but is not blocked by the
          database itself -- treat that as a UI convenience, not a real security boundary.
        </AlertDescription>
      </Alert>

      <div className="relative max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search modules..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-40">Module</TableHead>
              <TableHead className="w-1/5">Super Admin</TableHead>
              <TableHead className="w-1/4">Admin / HR</TableHead>
              <TableHead className="w-1/4">Manager</TableHead>
              <TableHead className="w-1/4">Employee</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState icon={SearchX} title="No matches" description="No module matches your search." />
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
