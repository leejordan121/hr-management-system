"use client";

import { GraduationCap } from "lucide-react";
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
import type { SkillCategory } from "@/lib/types/skill";

import type { EmployeeSkillRow } from "./page";

// Read-only -- skills are the employee's own self-reported data (managed at
// /skills-certifications), same reasoning as employee_skills only ever
// getting an admin_hr SELECT policy (0050), never an admin_hr manage-all
// one. This tab exists for the "Useful for: Promotions, Recruitment,
// Project assignment" review use case the module spec calls out, not to
// let HR edit someone else's skill list.
export function SkillsManager({ employeeSkills }: { employeeSkills: EmployeeSkillRow[] }) {
  const t = useTranslations("modules.employeeDirectory.skills");
  const tCategory = useTranslations("statusLabels.skillCategory");
  const tProficiency = useTranslations("statusLabels.proficiencyLevel");

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("skill")}</TableHead>
            <TableHead>{t("category")}</TableHead>
            <TableHead>{t("proficiency")}</TableHead>
            <TableHead>{t("notes")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {employeeSkills.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4}>
                <EmptyState
                  icon={GraduationCap}
                  title={t("noSkillsTitle")}
                  description={t("noSkillsDescription")}
                />
              </TableCell>
            </TableRow>
          ) : (
            employeeSkills.map((es) => (
              <TableRow key={es.id}>
                <TableCell className="font-medium">{es.skills?.name ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">
                  {es.skills ? tCategory(es.skills.category as SkillCategory) : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{tProficiency(es.proficiency_level)}</Badge>
                </TableCell>
                <TableCell className="max-w-64 truncate text-muted-foreground">
                  {es.notes ?? "—"}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
