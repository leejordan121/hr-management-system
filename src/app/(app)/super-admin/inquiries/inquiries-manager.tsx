"use client";

import { Inbox } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ContactInquiry } from "@/lib/types/contact";

import { setInquiryReviewed } from "./actions";

function formatDateTime(d: string): string {
  return new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function InquiriesManager({ inquiries: initial }: { inquiries: ContactInquiry[] }) {
  const t = useTranslations("modules.superAdmin.inquiries");
  const [inquiries, setInquiries] = useState(initial);
  const [isPending, startTransition] = useTransition();

  function handleToggleReviewed(inquiry: ContactInquiry) {
    const next = !inquiry.is_reviewed;
    setInquiries((prev) => prev.map((i) => (i.id === inquiry.id ? { ...i, is_reviewed: next } : i)));
    startTransition(async () => {
      const result = await setInquiryReviewed(inquiry.id, next);
      if ("error" in result) {
        toast.error(result.error);
        setInquiries((prev) => prev.map((i) => (i.id === inquiry.id ? { ...i, is_reviewed: !next } : i)));
      }
    });
  }

  if (inquiries.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title={t("noInquiriesTitle")}
        description={t("noInquiriesDescription")}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("name")}</TableHead>
            <TableHead>{t("email")}</TableHead>
            <TableHead>{t("company")}</TableHead>
            <TableHead>{t("message")}</TableHead>
            <TableHead>{t("received")}</TableHead>
            <TableHead>{t("status")}</TableHead>
            <TableHead className="w-24" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {inquiries.map((inquiry) => (
            <TableRow key={inquiry.id}>
              <TableCell className="font-medium">{inquiry.name}</TableCell>
              <TableCell>{inquiry.work_email}</TableCell>
              <TableCell>{inquiry.company_name ?? "—"}</TableCell>
              <TableCell className="max-w-xs truncate" title={inquiry.message}>
                {inquiry.message}
              </TableCell>
              <TableCell className="text-muted-foreground">{formatDateTime(inquiry.created_at)}</TableCell>
              <TableCell>
                <Badge variant={inquiry.is_reviewed ? "secondary" : "warning"}>
                  {inquiry.is_reviewed ? t("reviewed") : t("new")}
                </Badge>
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleToggleReviewed(inquiry)}
                >
                  {inquiry.is_reviewed ? t("markNew") : t("markReviewed")}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
