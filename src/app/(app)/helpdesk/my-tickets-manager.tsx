"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LifeBuoy, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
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
import { Textarea } from "@/components/ui/textarea";
import {
  TICKET_CATEGORY_LABELS,
  type HelpdeskTicket,
  type TicketStatus,
} from "@/lib/types/helpdesk";
import { createTicketSchema, type CreateTicketInput } from "@/lib/validations/helpdesk";
import type { VariantProps } from "class-variance-authority";

import { createTicket } from "./actions";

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

export function MyTicketsManager({ tickets }: { tickets: HelpdeskTicket[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const t = useTranslations("modules.helpdesk");
  const tc = useTranslations("common");
  const tsCat = useTranslations("statusLabels.ticketCategory");
  const tsStatus = useTranslations("statusLabels.ticketStatus");

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)}>
          <Plus />
          {t("newTicket")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{tc("title")}</TableHead>
              <TableHead>{t("updated")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={LifeBuoy}
                    title={t("noTickets")}
                    description={t("noTicketsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              tickets.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="text-muted-foreground">
                    {tsCat(ticket.category)}
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link href={`/helpdesk/${ticket.id}`} className="hover:underline">
                      {ticket.title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(ticket.updated_at)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[ticket.status]}>
                      {tsStatus(ticket.status)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <NewTicketDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}

function NewTicketDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.helpdesk");
  const tc = useTranslations("common");
  const tsCat = useTranslations("statusLabels.ticketCategory");

  const form = useForm({
    resolver: zodResolver(createTicketSchema),
    defaultValues: { category: "general" as const, title: "", message: "" },
  });

  function onSubmit(values: CreateTicketInput) {
    startTransition(async () => {
      const result = await createTicket(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("ticketOpened"));
      onOpenChange(false);
      router.push(`/helpdesk/${result.ticketId}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("newTicket")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("category")}</FormLabel>
                  <Select items={TICKET_CATEGORY_LABELS} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.keys(TICKET_CATEGORY_LABELS).map((value) => (
                        <SelectItem key={value} value={value}>
                          {tsCat(value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("title")}</FormLabel>
                  <FormControl>
                    <Input placeholder="Question about my payslip" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("describeQuestion")}</FormLabel>
                  <FormControl>
                    <Textarea rows={5} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? t("opening") : t("openTicket")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
