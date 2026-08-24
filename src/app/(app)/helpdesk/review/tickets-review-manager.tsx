"use client";

import { LifeBuoy } from "lucide-react";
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
import {
  TICKET_CATEGORY_LABELS,
  TICKET_STATUS_LABELS,
  type TicketStatus,
} from "@/lib/types/helpdesk";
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
  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Title</TableHead>
            <TableHead>Assigned to</TableHead>
            <TableHead>Updated</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tickets.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6}>
                <EmptyState
                  icon={LifeBuoy}
                  title="No tickets yet"
                  description="Tickets employees open will show up here."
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
                    {TICKET_CATEGORY_LABELS[ticket.category]}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {ticket.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Link href={`/helpdesk/${ticket.id}`} className="block">
                    {ticket.assignee?.full_name ?? ticket.assignee?.email ?? "Unassigned"}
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
                      {TICKET_STATUS_LABELS[ticket.status]}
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
