"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarColorClass } from "@/lib/avatar-color";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { Branch, Department } from "@/lib/types/company";
import type { Employee } from "@/lib/types/employee";
import type { Shift } from "@/lib/types/shift";
import {
  ASSIGNABLE_ROLE_VALUES,
  EMPLOYEE_STATUS_VALUES,
  EMPLOYMENT_TYPE_VALUES,
  employeeProfileSchema,
  type EmployeeProfileInput,
} from "@/lib/validations/employee";

import { resendInvite, updateEmployee, uploadEmployeeAvatar } from "../actions";

const NONE = "__none__";

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function EmployeeProfileForm({
  employee,
  branches,
  departments,
  people,
  shifts,
  canChangeRole,
  isAdminOrHr,
}: {
  employee: Employee;
  branches: Branch[];
  departments: Department[];
  people: Employee[];
  shifts: Shift[];
  canChangeRole: boolean;
  isAdminOrHr: boolean;
}) {
  const t = useTranslations("modules.employeeDirectory.profile");
  const tc = useTranslations("common");
  const tEmploymentType = useTranslations("statusLabels.employmentType");
  const tEmployeeStatus = useTranslations("statusLabels.employeeStatus");
  const tRole = useTranslations("statusLabels.role");
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [isResendingInvite, setIsResendingInvite] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(employee.avatar_url);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleResendInvite() {
    setIsResendingInvite(true);
    const result = await resendInvite(employee.id);
    setIsResendingInvite(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    toast.success(t("inviteResent"));
  }

  const displayName = employee.full_name ?? employee.email;

  const form = useForm({
    resolver: zodResolver(employeeProfileSchema),
    defaultValues: {
      full_name: employee.full_name ?? "",
      job_title: employee.job_title ?? "",
      employee_number: employee.employee_number ?? "",
      phone: employee.phone ?? "",
      gender: employee.gender ?? "",
      date_of_birth: employee.date_of_birth ?? "",
      nationality: employee.nationality ?? "",
      address_line1: employee.address_line1 ?? "",
      city: employee.city ?? "",
      country: employee.country ?? "",
      emergency_contact_name: employee.emergency_contact_name ?? "",
      emergency_contact_phone: employee.emergency_contact_phone ?? "",
      branch_id: employee.branch_id ?? "",
      department_id: employee.department_id ?? "",
      manager_id: employee.manager_id ?? "",
      shift_id: employee.shift_id ?? "",
      employment_type: employee.employment_type ?? "",
      employee_status: employee.employee_status,
      joining_date: employee.joining_date ?? "",
      confirmation_date: employee.confirmation_date ?? "",
      probation_end_date: employee.probation_end_date ?? "",
      contract_start_date: employee.contract_start_date ?? "",
      contract_end_date: employee.contract_end_date ?? "",
      work_location: employee.work_location ?? "",
      role: employee.role === "super_admin" ? "employee" : employee.role,
    },
  });

  function onSubmit(values: EmployeeProfileInput) {
    startTransition(async () => {
      const result = await updateEmployee(employee.id, values);
      if ("error" in result) {
        toast.error(result.error);
      } else {
        toast.success(t("employeeUpdated"));
      }
    });
  }

  // Base UI's <Select.Value> needs an explicit value->label map — see
  // employee-directory.tsx for the full explanation.
  const departmentItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
    }),
    [departments, t],
  );
  const branchItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
    }),
    [branches, t],
  );
  const managerItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(
        people.map((p) => [p.id, p.full_name ?? p.email]),
      ),
    }),
    [people, t],
  );
  const employmentTypeItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(EMPLOYMENT_TYPE_VALUES.map((type) => [type, tEmploymentType(type)])),
    }),
    [t, tEmploymentType],
  );
  // A deactivated shift shouldn't be offered for a new assignment, but if
  // this employee is already on one (deactivated after the fact), it must
  // stay visible here or the Select renders blank for their current value.
  const relevantShifts = useMemo(
    () => shifts.filter((s) => s.is_active || s.id === employee.shift_id),
    [shifts, employee.shift_id],
  );
  const shiftItems = useMemo(
    () => ({
      [NONE]: t("inheritFromDepartment"),
      ...Object.fromEntries(relevantShifts.map((s) => [s.id, s.name])),
    }),
    [relevantShifts, t],
  );
  const roleItems = useMemo(
    () => Object.fromEntries(ASSIGNABLE_ROLE_VALUES.map((role) => [role, tRole(role)])),
    [tRole],
  );
  const employeeStatusItems = useMemo(
    () => Object.fromEntries(EMPLOYEE_STATUS_VALUES.map((status) => [status, tEmployeeStatus(status)])),
    [tEmployeeStatus],
  );

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.set("avatar", file);
    const result = await uploadEmployeeAvatar(employee.id, formData);
    setIsUploading(false);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    setAvatarUrl(URL.createObjectURL(file));
    toast.success(t("photoUpdated"));
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="flex items-center gap-4">
            <Avatar className="size-16">
              <AvatarImage src={avatarUrl ?? undefined} alt={displayName} />
              <AvatarFallback className={cn("text-lg", avatarColorClass(employee.id))}>
                {initials(displayName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? t("uploading") : t("changePhoto")}
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">
                {employee.email}
              </p>
            </div>
            {isAdminOrHr && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isResendingInvite}
                onClick={handleResendInvite}
              >
                {isResendingInvite ? t("resendingInvite") : t("resendInvite")}
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("employmentInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("fullName")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="employee_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("employeeNumber")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="job_title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("jobTitle")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("role")}</FormLabel>
                  <Select
                    items={roleItems}
                    disabled={!canChangeRole}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ASSIGNABLE_ROLE_VALUES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {tRole(role)}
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
              name="department_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("department")}</FormLabel>
                  <Select
                    items={departmentItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("none")}</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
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
              name="branch_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("branch")}</FormLabel>
                  <Select
                    items={branchItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("none")}</SelectItem>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.name}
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
              name="manager_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("manager")}</FormLabel>
                  <Select
                    items={managerItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("none")}</SelectItem>
                      {people.map((person) => (
                        <SelectItem key={person.id} value={person.id}>
                          {person.full_name ?? person.email}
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
              name="shift_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("shift")}</FormLabel>
                  <Select
                    items={shiftItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>
                        {t("inheritFromDepartment")}
                      </SelectItem>
                      {relevantShifts.map((shift) => (
                        <SelectItem key={shift.id} value={shift.id}>
                          {shift.name}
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
              name="employment_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("employmentType")}</FormLabel>
                  <Select
                    items={employmentTypeItems}
                    value={field.value || NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("none")}</SelectItem>
                      {EMPLOYMENT_TYPE_VALUES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {tEmploymentType(type)}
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
              name="employee_status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("status")}</FormLabel>
                  <Select
                    items={employeeStatusItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {EMPLOYEE_STATUS_VALUES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {tEmployeeStatus(status)}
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
              name="work_location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("workLocation")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="joining_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("joiningDate")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmation_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("confirmationDate")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="probation_end_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("probationEndDate")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contract_start_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("contractStart")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contract_end_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("contractEnd")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("personalInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("phone")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("gender")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="date_of_birth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("dateOfBirth")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nationality"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nationality")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address_line1"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>{t("address")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("city")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("country")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="emergency_contact_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("emergencyContactName")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="emergency_contact_phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("emergencyContactPhone")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Button type="submit" disabled={isPending}>
          {isPending ? tc("saving") : tc("saveChanges")}
        </Button>
      </form>
    </Form>
  );
}
