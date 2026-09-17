import { getTranslations } from "next-intl/server";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { UserRole } from "@/lib/supabase/get-profile";
import type { EmployeeStatus } from "@/lib/types/employee";

export type CompanyEmployeeRow = {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  employee_status: EmployeeStatus | null;
  is_active: boolean;
  created_at: string;
};

const ROLE_BADGE_VARIANT: Record<UserRole, "default" | "secondary" | "outline"> = {
  super_admin: "default",
  company_admin: "secondary",
  hr: "secondary",
  manager: "outline",
  employee: "outline",
};

// A support-view roster, deliberately read-only and search-free -- the
// company's own /employees page already has full CRUD and search for its
// own admin/HR; this exists purely so a super-admin drilling into "who's
// actually in this customer's account" from the platform-wide Companies
// or Users list doesn't have to log in as that company to find out.
export async function CompanyEmployeesTable({ employees }: { employees: CompanyEmployeeRow[] }) {
  const t = await getTranslations("modules.superAdmin.companies");
  const tRole = await getTranslations("statusLabels.role");
  const tEmployeeStatus = await getTranslations("statusLabels.employeeStatus");

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {t("employees")} ({employees.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {employees.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noEmployeesYet")}</p>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("nameColumn")}</TableHead>
                  <TableHead>{t("emailColumn")}</TableHead>
                  <TableHead>{t("roleColumn")}</TableHead>
                  <TableHead>{t("employeeStatusColumn")}</TableHead>
                  <TableHead>{t("joinedColumn")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">
                      {employee.full_name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{employee.email}</TableCell>
                    <TableCell>
                      <Badge variant={ROLE_BADGE_VARIANT[employee.role]}>{tRole(employee.role)}</Badge>
                    </TableCell>
                    <TableCell>
                      {employee.employee_status ? (
                        <Badge variant={employee.is_active ? "success" : "outline"}>
                          {tEmployeeStatus(employee.employee_status)}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(employee.created_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
