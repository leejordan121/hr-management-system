"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { onboardingProgress } from "@/lib/types/onboarding";

import type { OnboardingListRow } from "./page";

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function OnboardingTrackingManager({ rows }: { rows: OnboardingListRow[] }) {
  const t = useTranslations("modules.onboarding");
  const tc = useTranslations("common");

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc("employee")}</TableHead>
            <TableHead>{t("joiningDate")}</TableHead>
            <TableHead>{t("progress")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3}>
                <EmptyState
                  icon={UserPlus}
                  title={t("noOnboarding")}
                  description={t("noOnboardingDescription")}
                />
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => {
              const { done, total } = onboardingProgress(row.checklist);
              return (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    {row.employee ? (
                      <Link href={`/employees/${row.employee.id}`} className="hover:underline">
                        {row.employee.full_name ?? row.employee.email}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(row.employee?.joining_date ?? null)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {t("completeOf", { done, total })}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
