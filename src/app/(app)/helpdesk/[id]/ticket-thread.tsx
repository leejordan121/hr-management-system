"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("modules.helpdesk");
  const tsCat = useTranslations("statusLabels.ticketCategory");
  const tsStatus = useTranslations("statusLabels.ticketStatus");

  const canReply = isAdminOrHr || ticket.status !== "closed";

  function handleStatusChange(status: TicketStatus) {
    startTransition(async () => {
      const result = await updateTicketStatus(ticket.id, { status });
      if ("error" in result) toast.error(result.error);
      else toast.success(t("statusUpdated"));
    });
  }

  function handleAssign(assigneeId: string | null) {
    startTransition(async () => {
      const result = await assignTicket(ticket.id, !assigneeId || assigneeId === UNASSIGNED ? null : assigneeId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("ticketAssigned"));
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
      toast.success(nextStatus === "closed" ? t("ticketClosed") : t("ticketReopened"));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{tsCat(ticket.category)}</Badge>
          {isAdminOrHr ? (
            <Select
              items={TICKET_STATUS_LABELS}
              value={ticket.status}
              onValueChange={(v) => handleStatusChange(v as TicketStatus)}
            >
              <SelectTrigger className="h-8 w-36">
                <Badge variant={STATUS_BADGE_VARIANT[ticket.status]} className="mr-1">
                  {tsStatus(ticket.status)}
                </Badge>
              </SelectTrigger>
              <SelectContent>
                {Object.keys(TICKET_STATUS_LABELS).map((value) => (
                  <SelectItem key={value} value={value}>
                    {tsStatus(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Badge variant={STATUS_BADGE_VARIANT[ticket.status]}>{tsStatus(ticket.status)}</Badge>
          )}
        </div>

        {isAdminOrHr ? (
          <Select
            items={{ [UNASSIGNED]: t("unassigned"), ...Object.fromEntries(adminHrOptions.map((a) => [a.id, a.full_name ?? a.email])) }}
            value={ticket.assigned_to ?? UNASSIGNED}
            onValueChange={handleAssign}
          >
            <SelectTrigger className="h-8 w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>{t("unassigned")}</SelectItem>
              {adminHrOptions.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.full_name ?? a.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Button variant="outline" size="sm" disabled={isPending} onClick={handleCloseOrReopen}>
            {ticket.status === "closed" ? t("reopen") : t("closeTicket")}
          </Button>
        )}
      </div>

      <div className="space-y-3 rounded-lg border bg-card p-4 shadow-sm">
        {messages.map((message) => {
          const isMine = message.sender_id === currentUserId;
          const senderName = message.sender?.full_name ?? message.sender?.email ?? t("unknown");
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
          {t("ticketClosedMessage")}
        </p>
      )}
    </div>
  );
}

function ReplyForm({ ticketId }: { ticketId: string }) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.helpdesk");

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
                <Textarea rows={2} placeholder={t("writeReply")} {...field} />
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
