"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HeartPulse, MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type {
  BenefitEnrollmentStatus,
  BenefitPlanStatus,
} from "@/lib/types/benefit";
import type { BenefitPlan } from "@/lib/types/benefit";
import { benefitPlanSchema, type BenefitPlanInput } from "@/lib/validations/benefit";
import type { VariantProps } from "class-variance-authority";

import type { EnrollmentRow, SelectableEmployee } from "./page";
import {
  archiveOrDeleteBenefitPlan,
  createBenefitPlan,
  enrollEmployeeInPlan,
  terminateEnrollment,
  updateBenefitPlan,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const PLAN_STATUS_BADGE_VARIANT: Record<BenefitPlanStatus, BadgeVariant> = {
  active: "success",
  inactive: "outline",
};

const ENROLLMENT_STATUS_BADGE_VARIANT: Record<BenefitEnrollmentStatus, BadgeVariant> = {
  enrolled: "success",
  waived: "secondary",
  terminated: "outline",
};

function formatMoney(n: number): string {
  return `$${n.toFixed(2)}`;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function BenefitsManager({
  plans,
  enrollments,
  employees,
  usedByEnrollment,
}: {
  plans: BenefitPlan[];
  enrollments: EnrollmentRow[];
  employees: SelectableEmployee[];
  usedByEnrollment: Record<string, number>;
}) {
  const t = useTranslations("modules.company.benefits");
  return (
    <Tabs defaultValue="plans">
      <TabsList>
        <TabsTrigger value="plans">{t("plans")}</TabsTrigger>
        <TabsTrigger value="enrollments">{t("enrollments")}</TabsTrigger>
      </TabsList>
      <TabsContent value="plans">
        <PlansTab plans={plans} />
      </TabsContent>
      <TabsContent value="enrollments">
        <EnrollmentsTab
          enrollments={enrollments}
          plans={plans}
          employees={employees}
          usedByEnrollment={usedByEnrollment}
        />
      </TabsContent>
    </Tabs>
  );
}

function PlansTab({ plans }: { plans: BenefitPlan[] }) {
  const t = useTranslations("modules.company.benefits");
  const tc = useTranslations("common");
  const tType = useTranslations("statusLabels.benefitPlanType");
  const [formOpen, setFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<BenefitPlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<BenefitPlan | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingPlan(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(plan: BenefitPlan) {
    setEditingPlan(plan);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newPlan")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{tc("type")}</TableHead>
              <TableHead>{t("provider")}</TableHead>
              <TableHead>{t("employeeCost")}</TableHead>
              <TableHead>{t("employerCost")}</TableHead>
              <TableHead>{t("annualLimit")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <EmptyState
                    icon={HeartPulse}
                    title={t("noPlansTitle")}
                    description={t("noPlansDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="font-medium">{plan.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {tType(plan.type)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{plan.provider ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMoney(plan.employee_cost)}/mo
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMoney(plan.employer_cost)}/mo
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {plan.annual_limit !== null ? formatMoney(plan.annual_limit) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={PLAN_STATUS_BADGE_VARIANT[plan.status]}>
                      {plan.status === "active" ? tc("active") : tc("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(plan)}>{tc("edit")}</DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingPlan(plan)}
                        >
                          {tc("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PlanFormDialog
        key={editingPlan?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        plan={editingPlan}
      />

      <Dialog open={!!deletingPlan} onOpenChange={(open) => !open && setDeletingPlan(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deletePlan")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingPlan?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingPlan(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingPlan) return;
                  const result = await archiveOrDeleteBenefitPlan(deletingPlan.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("planRemoved"));
                    setDeletingPlan(null);
                  }
                })
              }
            >
              {tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PlanFormDialog({
  open,
  onOpenChange,
  plan,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: BenefitPlan | null;
}) {
  const t = useTranslations("modules.company.benefits");
  const tc = useTranslations("common");
  const tType = useTranslations("statusLabels.benefitPlanType");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(benefitPlanSchema),
    defaultValues: {
      name: plan?.name ?? "",
      type: plan?.type ?? "health",
      provider: plan?.provider ?? "",
      description: plan?.description ?? "",
      employee_cost: plan?.employee_cost ?? 0,
      employer_cost: plan?.employer_cost ?? 0,
      annual_limit: plan?.annual_limit ?? "",
      status: plan?.status ?? "active",
    },
  });

  function onSubmit(values: BenefitPlanInput) {
    startTransition(async () => {
      const result = plan ? await updateBenefitPlan(plan.id, values) : await createBenefitPlan(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(plan ? t("planUpdated") : t("planCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{plan ? t("editPlan") : t("newPlan")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("name")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tc("type")}</FormLabel>
                    <Select
                      items={{
                        health: tType("health"),
                        dental: tType("dental"),
                        vision: tType("vision"),
                        life: tType("life"),
                        retirement: tType("retirement"),
                        other: tType("other"),
                      }}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="health">{tType("health")}</SelectItem>
                        <SelectItem value="dental">{tType("dental")}</SelectItem>
                        <SelectItem value="vision">{tType("vision")}</SelectItem>
                        <SelectItem value="life">{tType("life")}</SelectItem>
                        <SelectItem value="retirement">{tType("retirement")}</SelectItem>
                        <SelectItem value="other">{tType("other")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="provider"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("providerOptional")}</FormLabel>
                    <FormControl>
                      <Input placeholder={t("providerPlaceholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("description")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="employee_cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("employeeCostPerMonth")}</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="employer_cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("employerCostPerMonth")}</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="annual_limit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("annualLimitOptional")}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={t("noLimit")}
                      {...field}
                      value={field.value as number | string}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("status")}</FormLabel>
                  <Select
                    items={{ active: tc("active"), inactive: tc("inactive") }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">{tc("active")}</SelectItem>
                      <SelectItem value="inactive">{tc("inactive")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : plan ? tc("saveChanges") : t("createPlan")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function EnrollmentsTab({
  enrollments,
  plans,
  employees,
  usedByEnrollment,
}: {
  enrollments: EnrollmentRow[];
  plans: BenefitPlan[];
  employees: SelectableEmployee[];
  usedByEnrollment: Record<string, number>;
}) {
  const t = useTranslations("modules.company.benefits");
  const tc = useTranslations("common");
  const tEnrollStatus = useTranslations("statusLabels.benefitEnrollmentStatus");
  const tCoverage = useTranslations("statusLabels.benefitCoverageLevel");
  const [planId, setPlanId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [isPending, startTransition] = useTransition();

  const activePlans = plans.filter((p) => p.status === "active");

  function handleEnroll() {
    if (!planId || !employeeId) return;
    startTransition(async () => {
      const result = await enrollEmployeeInPlan(planId, employeeId);
      if ("error" in result) toast.error(result.error);
      else {
        toast.success(t("employeeEnrolled"));
        setPlanId("");
        setEmployeeId("");
      }
    });
  }

  function handleTerminate(enrollmentId: string) {
    startTransition(async () => {
      const result = await terminateEnrollment(enrollmentId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("enrollmentTerminated"));
    });
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap gap-2">
        <Select
          items={Object.fromEntries(activePlans.map((p) => [p.id, p.name]))}
          value={planId}
          onValueChange={(v) => setPlanId(v ?? "")}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={t("choosePlan")} />
          </SelectTrigger>
          <SelectContent>
            {activePlans.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={Object.fromEntries(employees.map((e) => [e.id, e.full_name ?? e.email]))}
          value={employeeId}
          onValueChange={(v) => setEmployeeId(v ?? "")}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={t("chooseEmployee")} />
          </SelectTrigger>
          <SelectContent>
            {employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.full_name ?? e.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={handleEnroll} disabled={!planId || !employeeId || isPending}>
          {t("enroll")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("plan")}</TableHead>
              <TableHead>{t("coverage")}</TableHead>
              <TableHead>{t("enrolledCol")}</TableHead>
              <TableHead>{t("usage")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {enrollments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={HeartPulse}
                    title={t("noEnrollmentsTitle")}
                    description={t("noEnrollmentsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              enrollments.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">
                    {e.employee?.full_name ?? e.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell>{e.plan?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{tCoverage(e.coverage_level)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(e.enrolled_date)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {e.plan?.annual_limit != null
                      ? t("usedOf", {
                          used: formatMoney(usedByEnrollment[e.id] ?? 0),
                          total: formatMoney(e.plan.annual_limit),
                        })
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={ENROLLMENT_STATUS_BADGE_VARIANT[e.status]}>
                      {tEnrollStatus(e.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {e.status !== "terminated" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleTerminate(e.id)}
                      >
                        {t("terminate")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
