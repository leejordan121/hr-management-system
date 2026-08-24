"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  TICKET_CATEGORY_LABELS,
  TICKET_STATUS_LABELS,
  type TicketStatus,
} from "@/lib/types/helpdesk";
import { messageSchema, type MessageInput } from "@/lib/validations/helpdesk";
import type { VariantProps } from "class-variance-authority";

import type { AdminHrOption, MessageRow, TicketDetail } from "./page";
import { addMessage, assignTicket, updateTicketStatus } from "../actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<TicketStatus, BadgeVariant> = {
  open: "warning",
  in_progress: "secondary",
  resolved: "success",
  closed: "outline",
};

const UNASSIGNED = "__unassigned__";

function formatDateTime(d: string): string {
  return new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function TicketThread({
  ticket,
  messages,
  currentUserId,
  isAdminOrHr,
  adminHrOptions,
}: {
  ticket: TicketDetail;
  messages: MessageRow[];
  currentUserId: string;
  isAdminOrHr: boolean;
  adminHrOptions: AdminHrOption[];
}) {
  const [isPending, startTransition] = useTransition();

  const canReply = isAdminOrHr || ticket.status !== "closed";

  function handleStatusChange(status: TicketStatus) {
    startTransition(async () => {
      const result = await updateTicketStatus(ticket.id, { status });
      if ("error" in result) toast.error(result.error);
      else toast.success("Status updated");
    });
  }

  function handleAssign(assigneeId: string | null) {
    startTransition(async () => {
      const result = await assignTicket(ticket.id, !assigneeId || assigneeId === UNASSIGNED ? null : assigneeId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Ticket assigned");
    });
  }

  function handleCloseOrReopen() {
    startTransition(async () => {
      const nextStatus = ticket.status === "closed" ? "open" : "closed";
      const result = await updateTicketStatus(ticket.id, { status: nextStatus });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(nextStatus === "closed" ? "Ticket closed" : "Ticket reopened");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{TICKET_CATEGORY_LABELS[ticket.category]}</Badge>
          {isAdminOrHr ? (
            <Select
              items={TICKET_STATUS_LABELS}
              value={ticket.status}
              onValueChange={(v) => handleStatusChange(v as TicketStatus)}
            >
              <SelectTrigger className="h-8 w-36">
                <Badge variant={STATUS_BADGE_VARIANT[ticket.status]} className="mr-1">
                  {TICKET_STATUS_LABELS[ticket.status]}
                </Badge>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TICKET_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Badge variant={STATUS_BADGE_VARIANT[ticket.status]}>{TICKET_STATUS_LABELS[ticket.status]}</Badge>
          )}
        </div>

        {isAdminOrHr ? (
          <Select
            items={{ [UNASSIGNED]: "Unassigned", ...Object.fromEntries(adminHrOptions.map((a) => [a.id, a.full_name ?? a.email])) }}
            value={ticket.assigned_to ?? UNASSIGNED}
            onValueChange={handleAssign}
          >
            <SelectTrigger className="h-8 w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
              {adminHrOptions.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.full_name ?? a.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Button variant="outline" size="sm" disabled={isPending} onClick={handleCloseOrReopen}>
            {ticket.status === "closed" ? "Reopen" : "Close ticket"}
          </Button>
        )}
      </div>

      <div className="space-y-3 rounded-lg border bg-card p-4 shadow-sm">
        {messages.map((message) => {
          const isMine = message.sender_id === currentUserId;
          const senderName = message.sender?.full_name ?? message.sender?.email ?? "Unknown";
          return (
            <div key={message.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-lg px-3 py-2 ${isMine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                <p className="text-xs font-medium opacity-80">{senderName}</p>
                <p className="whitespace-pre-wrap text-sm">{message.body}</p>
                <p className="mt-1 text-right text-xs opacity-60">{formatDateTime(message.created_at)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {canReply ? (
        <ReplyForm ticketId={ticket.id} />
      ) : (
        <p className="rounded-lg border bg-muted/50 p-3 text-center text-sm text-muted-foreground">
          This ticket is closed. Reopen it to send another message.
        </p>
      )}
    </div>
  );
}

function ReplyForm({ ticketId }: { ticketId: string }) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(messageSchema),
    defaultValues: { body: "" },
  });

  function onSubmit(values: MessageInput) {
    startTransition(async () => {
      const result = await addMessage(ticketId, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      form.reset();
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-start gap-2">
        <FormField
          control={form.control}
          name="body"
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormControl>
                <Textarea rows={2} placeholder="Write a reply..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="icon" disabled={isPending}>
          <Send />
        </Button>
      </form>
    </Form>
  );
}
