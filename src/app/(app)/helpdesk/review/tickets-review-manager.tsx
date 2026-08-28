"use client";

import { LifeBuoy } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type TicketStatus } from "@/lib/types/helpdesk";
import type { VariantProps } from "class-variance-authority";

import type { ReviewTicketRow } from "./page";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<TicketStatus, BadgeVariant> = {
  open: "warning",
  in_progress: "secondary",
  resolved: "success",
  closed: "outline",
};

function formatDateTime(d: string): string {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function TicketsReviewManager({ tickets }: { tickets: ReviewTicketRow[] }) {
  const t = useTranslations("modules.helpdesk");
  const tc = useTranslations("common");
  const tsCat = useTranslations("statusLabels.ticketCategory");
  const tsStatus = useTranslations("statusLabels.ticketStatus");

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc("employee")}</TableHead>
            <TableHead>{tc("category")}</TableHead>
            <TableHead>{tc("title")}</TableHead>
            <TableHead>{t("assignedTo")}</TableHead>
            <TableHead>{t("updated")}</TableHead>
            <TableHead>{tc("status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tickets.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6}>
                <EmptyState
                  icon={LifeBuoy}
                  title={t("noTickets")}
                  description={t("noTicketsReviewDescription")}
                />
              </TableCell>
            </TableRow>
          ) : (
            tickets.map((ticket) => (
              <TableRow key={ticket.id} className="cursor-pointer">
                <TableCell className="font-medium">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {ticket.employee?.full_name ?? ticket.employee?.email ?? "—"}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {tsCat(ticket.category)}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {ticket.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {ticket.assignee?.full_name ?? ticket.assignee?.email ?? t("unassigned")}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {formatDateTime(ticket.updated_at)}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    <Badge variant={STATUS_BADGE_VARIANT[ticket.status]}>
                      {tsStatus(ticket.status)}
                    </Badge>
                  </Link>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
