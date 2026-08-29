"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LeaveBalance, LeaveRequest, LeaveType } from "@/lib/types/leave";

import { upsertLeaveBalance } from "./leave-actions";

export function LeaveBalancesManager({
  employeeId,
  leaveTypes,
  balances,
  requests,
  year,
}: {
  employeeId: string;
  leaveTypes: LeaveType[];
  balances: LeaveBalance[];
  requests: LeaveRequest[];
  year: number;
}) {
  const t = useTranslations("modules.employeeDirectory.leave");
  const balanceByType = useMemo(
    () => new Map(balances.map((b) => [b.leave_type_id, b])),
    [balances],
  );

  const usageByType = useMemo(() => {
    const map = new Map<string, { used: number; pending: number }>();
    for (const request of requests) {
      if (new Date(`${request.start_date}T00:00:00`).getFullYear() !== year) continue;
      if (request.status !== "approved" && request.status !== "pending") continue;
      const entry = map.get(request.leave_type_id) ?? { used: 0, pending: 0 };
      if (request.status === "approved") entry.used += request.days_count;
      if (request.status === "pending") entry.pending += request.days_count;
      map.set(request.leave_type_id, entry);
    }
    return map;
  }, [requests, year]);

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("leaveType")}</TableHead>
            <TableHead>{t("allocated", { year })}</TableHead>
            <TableHead>{t("used")}</TableHead>
            <TableHead>{t("pending")}</TableHead>
            <TableHead>{t("remaining")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {leaveTypes.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                {t("noLeaveTypes")}
              </TableCell>
            </TableRow>
          ) : (
            leaveTypes.map((type) => (
              <BalanceRow
                key={type.id}
                employeeId={employeeId}
                leaveType={type}
                balance={balanceByType.get(type.id) ?? null}
                usage={usageByType.get(type.id) ?? { used: 0, pending: 0 }}
                year={year}
              />
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function BalanceRow({
  employeeId,
  leaveType,
  balance,
  usage,
  year,
}: {
  employeeId: string;
  leaveType: LeaveType;
  balance: LeaveBalance | null;
  usage: { used: number; pending: number };
  year: number;
}) {
  const t = useTranslations("modules.employeeDirectory.leave");
  const tc = useTranslations("common");
  const [value, setValue] = useState(String(balance?.allocated_days ?? 0));
  const [isPending, startTransition] = useTransition();

  const allocated = Number(value) || 0;
  const remaining = allocated - usage.used - usage.pending;

  function save() {
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < 0) {
      toast.error(t("invalidDays"));
      return;
    }
    startTransition(async () => {
      const result = await upsertLeaveBalance(employeeId, leaveType.id, year, {
        allocated_days: parsed,
      });
      if ("error" in result) {
        toast.error(result.error);
      } else {
        toast.success(t("allocationUpdated", { name: leaveType.name }));
      }
    });
  }

  return (
    <TableRow>
      <TableCell className="font-medium">{leaveType.name}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            max={365}
            step={0.5}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-24"
          />
          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={save}
          >
            {tc("save")}
          </Button>
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">{usage.used}</TableCell>
      <TableCell className="text-muted-foreground">{usage.pending}</TableCell>
      <TableCell className="font-medium">{remaining}</TableCell>
    </TableRow>
  );
}
