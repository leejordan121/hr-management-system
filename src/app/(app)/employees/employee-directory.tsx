"use client";

import { Plus, Search, SearchX, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarColorClass } from "@/lib/avatar-color";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { Branch, Department } from "@/lib/types/company";
import type { Employee, EmployeeStatus } from "@/lib/types/employee";
import { EMPLOYEE_STATUS_VALUES } from "@/lib/validations/employee";
import type { VariantProps } from "class-variance-authority";

import { InviteEmployeeDialog } from "./invite-employee-dialog";

const ALL = "__all__";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<EmployeeStatus, BadgeVariant> = {
  active: "success",
  probation: "warning",
  on_leave: "secondary",
  suspended: "destructive",
  resigned: "outline",
  terminated: "destructive",
  retired: "outline",
  archived: "outline",
};

type EmployeeRow = Employee & {
  departments: { name: string } | null;
  branches: { name: string } | null;
};

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function EmployeeDirectory({
  companyId,
  employees,
  branches,
  departments,
  initialStatusFilter,
  initialDepartmentFilter,
}: {
  companyId: string;
  employees: EmployeeRow[];
  branches: Branch[];
  departments: Department[];
  initialStatusFilter?: string;
  initialDepartmentFilter?: string;
}) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState(
    initialDepartmentFilter ?? ALL,
  );
  const [branchFilter, setBranchFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter ?? ALL);
  const [inviteOpen, setInviteOpen] = useState(false);
  const t = useTranslations("modules.employeeDirectory.list");
  const tStatus = useTranslations("statusLabels.employeeStatus");
  const tEmploymentType = useTranslations("statusLabels.employmentType");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter((employee) => {
      if (
        query &&
        !employee.full_name?.toLowerCase().includes(query) &&
        !employee.email.toLowerCase().includes(query) &&
        !employee.job_title?.toLowerCase().includes(query) &&
        !employee.employee_number?.toLowerCase().includes(query)
      ) {
        return false;
      }
      if (departmentFilter !== ALL && employee.department_id !== departmentFilter) {
        return false;
      }
      if (branchFilter !== ALL && employee.branch_id !== branchFilter) {
        return false;
      }
      if (statusFilter !== ALL && employee.employee_status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [employees, search, departmentFilter, branchFilter, statusFilter]);

  // Base UI's <Select.Value> needs an explicit value->label map to render
  // the selected label — unlike Radix, it won't infer it from the rendered
  // <SelectItem> children.
  const departmentItems = useMemo<Record<string, string>>(
    () => ({
      [ALL]: t("allDepartments"),
      ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
    }),
    [departments, t],
  );
  const branchItems = useMemo<Record<string, string>>(
    () => ({
      [ALL]: t("allBranches"),
      ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
    }),
    [branches, t],
  );
  const statusItems = useMemo<Record<string, string>>(
    () => ({
      [ALL]: t("allStatuses"),
      ...Object.fromEntries(EMPLOYEE_STATUS_VALUES.map((status) => [status, tStatus(status)])),
    }),
    [t, tStatus],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t("searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 pl-8"
            />
          </div>
          <Select
            value={departmentFilter}
            onValueChange={(v) => setDepartmentFilter(v ?? ALL)}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder={t("department")}>
                {(value: string) => departmentItems[value] ?? t("department")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allDepartments")}</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={branchFilter}
            onValueChange={(v) => setBranchFilter(v ?? ALL)}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder={t("branch")}>
                {(value: string) => branchItems[value] ?? t("branch")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allBranches")}</SelectItem>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v ?? ALL)}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder={t("status")}>
                {(value: string) => statusItems[value] ?? t("status")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
              {EMPLOYEE_STATUS_VALUES.map((status) => (
                <SelectItem key={status} value={status}>
                  {tStatus(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setInviteOpen(true)}>
          <Plus />
          {t("addEmployee")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{t("jobTitle")}</TableHead>
              <TableHead>{t("department")}</TableHead>
              <TableHead>{t("branch")}</TableHead>
              <TableHead>{t("type")}</TableHead>
              <TableHead>{t("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  {employees.length === 0 ? (
                    <EmptyState
                      icon={UserRound}
                      title={t("noEmployeesTitle")}
                      description={t("noEmployeesDescription")}
                    />
                  ) : (
                    <EmptyState
                      icon={SearchX}
                      title={t("noMatchesTitle")}
                      description={t("noMatchesDescription")}
                    />
                  )}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((employee) => {
                const name = employee.full_name ?? employee.email;
                return (
                  <TableRow key={employee.id}>
                    <TableCell>
                      <Link
                        href={`/employees/${employee.id}`}
                        className="flex items-center gap-3 hover:underline"
                      >
                        <Avatar className="size-8">
                          <AvatarImage
                            src={employee.avatar_url ?? undefined}
                            alt={name}
                          />
                          <AvatarFallback className={avatarColorClass(employee.id)}>
                            {initials(name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{name}</p>
                          <p className="text-xs text-muted-foreground">
                            {employee.email}
                          </p>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {employee.employee_number ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {employee.job_title ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {employee.departments?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {employee.branches?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {employee.employment_type
                        ? tEmploymentType(employee.employment_type)
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[employee.employee_status]}>
                        {tStatus(employee.employee_status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <InviteEmployeeDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        companyId={companyId}
        branches={branches}
        departments={departments}
        managers={employees}
      />
    </div>
  );
}
