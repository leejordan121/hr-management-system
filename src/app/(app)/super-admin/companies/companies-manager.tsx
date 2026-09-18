"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, MoreHorizontal, Plus, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { slugify } from "@/lib/slugify";
import type { Company } from "@/lib/types/company";
import {
  PLAN_LABELS,
  type CompanySubscription,
  type PlanLimitCrossing,
} from "@/lib/types/subscription";
import {
  createCompanySchema,
  type CreateCompanyInput,
} from "@/lib/validations/company";
import type { VariantProps } from "class-variance-authority";

import { createCompany, setCompanyActive, setSubscriptionStatus } from "./actions";

export type CompanyRow = Company & {
  employeeCount: number;
  subscription: CompanySubscription | null;
  planLimitCrossing: PlanLimitCrossing | null;
};

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const SUBSCRIPTION_STATUS_VARIANT: Record<CompanySubscription["status"], BadgeVariant> = {
  trialing: "warning",
  active: "success",
  paused: "destructive",
};

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function CompaniesManager({ companies }: { companies: CompanyRow[] }) {
  const t = useTranslations("modules.superAdmin.companies");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.subscriptionStatus");
  const [open, setOpen] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pausingCompany, setPausingCompany] = useState<CompanyRow | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleResume(companyId: string) {
    startTransition(async () => {
      const result = await setSubscriptionStatus(companyId, "active");
      if ("error" in result) toast.error(result.error);
      else toast.success(t("accessResumed"));
    });
  }

  function handleConfirmPause() {
    if (!pausingCompany) return;
    startTransition(async () => {
      const result = await setSubscriptionStatus(pausingCompany.id, "paused");
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("accessPaused"));
      setPausingCompany(null);
    });
  }

  const form = useForm({
    resolver: zodResolver(createCompanySchema),
    defaultValues: { name: "", slug: "" },
  });

  function onSubmit(values: CreateCompanyInput) {
    startTransition(async () => {
      const result = await createCompany(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("companyCreated"));
      form.reset({ name: "", slug: "" });
      setSlugTouched(false);
      setOpen(false);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button />}>
            <Plus />
            {t("newCompany")}
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("createCompany")}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("companyName")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            if (!slugTouched) {
                              form.setValue("slug", slugify(e.target.value));
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("slug")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(e) => {
                            setSlugTouched(true);
                            field.onChange(e);
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? t("creating") : t("createCompanyAction")}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("employees")}</TableHead>
              <TableHead>{t("plan")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("billingEnds")}</TableHead>
              <TableHead>{t("created")}</TableHead>
              <TableHead className="text-right">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {companies.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={Building2}
                    title={t("noCompaniesTitle")}
                    description={t("noCompaniesDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              companies.map((company) => {
                const subscription = company.subscription;
                const isPaused = subscription?.status === "paused";
                return (
                  <TableRow key={company.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/super-admin/companies/${company.id}`}
                        className="hover:underline"
                      >
                        {company.name}
                      </Link>
                      {!company.is_active && (
                        <Badge variant="outline" className="ml-2">
                          {tc("inactive")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {company.employeeCount}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {subscription ? (
                        <div className="flex items-center gap-1.5">
                          <span>{PLAN_LABELS[subscription.plan]}</span>
                          {company.planLimitCrossing?.plan === subscription.plan && (
                            <span
                              className="flex items-center gap-1 text-warning"
                              title={t("overLimitSince", {
                                date: formatDate(company.planLimitCrossing.crossed_at),
                                count: company.planLimitCrossing.employee_count,
                                limit: company.planLimitCrossing.employee_limit,
                              })}
                            >
                              <TriangleAlert className="size-3.5" />
                            </span>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      {subscription ? (
                        <Badge variant={SUBSCRIPTION_STATUS_VARIANT[subscription.status]}>
                          {tStatus(subscription.status)}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {subscription?.status === "trialing"
                        ? formatDate(subscription.trial_ends_at)
                        : subscription?.status === "active"
                          ? t("ongoing")
                          : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(company.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isPending || !subscription}
                          onClick={() =>
                            isPaused ? handleResume(company.id) : setPausingCompany(company)
                          }
                        >
                          {isPaused ? t("resumeBilling") : t("pauseBilling")}
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() =>
                                startTransition(async () => {
                                  const result = await setCompanyActive(
                                    company.id,
                                    !company.is_active,
                                  );
                                  if ("error" in result) toast.error(result.error);
                                })
                              }
                            >
                              {company.is_active ? t("deactivateAccount") : t("activateAccount")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!pausingCompany} onOpenChange={(next) => !next && setPausingCompany(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("pauseConfirmTitle", { name: pausingCompany?.name ?? "" })}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("pauseConfirmBody")}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPausingCompany(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button variant="destructive" onClick={handleConfirmPause} disabled={isPending}>
              {t("pauseBilling")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
