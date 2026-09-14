import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalRequest } from "@/lib/types/approval";
import { EMPLOYEE_REQUEST_TYPE_LABELS } from "@/lib/types/employee-request";
import { PROFILE_CHANGE_FIELD_LABELS, type ProfileChangeRequest } from "@/lib/types/profile-change";

import { ApprovalsManager, type PendingApprovalRow } from "./approvals-manager";

type EmployeeRef = { full_name: string | null; email: string; employee_number: string | null } | null;

export default async function ApprovalsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const isAdminOrHr = profile.role === "company_admin" || profile.role === "hr";
  const supabase = await createClient();

  const { data: requests } = await supabase
    .from("approval_requests")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: true })
    .returns<ApprovalRequest[]>();

  // Row-level access is already scoped by RLS (a manager only sees their
  // reports' requests, admin/hr sees the whole company); for a manager we
  // additionally only want requests that are actually awaiting THEM right
  // now, not ones sitting at a step further down the chain they can see but
  // can't act on. Admin/hr can always finalize regardless of step, so no
  // extra filtering applies to them. `steps` is a Postgres array using
  // 1-based indexing to match `current_step_order`, so accessing it from a
  // plain JS array needs a -1 offset.
  const actionable = isAdminOrHr
    ? (requests ?? [])
    : (requests ?? []).filter(
        (r) => r.steps[r.current_step_order - 1] === "manager_of_record",
      );

  const idsByType = {
    leave_request: actionable.filter((r) => r.subject_type === "leave_request").map((r) => r.subject_id),
    expense: actionable.filter((r) => r.subject_type === "expense").map((r) => r.subject_id),
    offboarding: actionable.filter((r) => r.subject_type === "offboarding").map((r) => r.subject_id),
    time_entry: actionable.filter((r) => r.subject_type === "time_entry").map((r) => r.subject_id),
    profile_change: actionable.filter((r) => r.subject_type === "profile_change").map((r) => r.subject_id),
    employee_request: actionable.filter((r) => r.subject_type === "employee_request").map((r) => r.subject_id),
    benefit_claim: actionable.filter((r) => r.subject_type === "benefit_claim").map((r) => r.subject_id),
    shift_change: actionable.filter((r) => r.subject_type === "shift_change").map((r) => r.subject_id),
  };

  const [
    { data: leaveRows },
    { data: expenseRows },
    { data: offboardingRows },
    { data: timeEntryRows },
    { data: profileChangeRows },
    { data: employeeRequestRows },
    { data: benefitClaimRows },
    { data: shiftChangeRows },
  ] = await Promise.all([
      idsByType.leave_request.length
        ? supabase
            .from("leave_requests")
            .select(
              "id, start_date, end_date, days_count, leave_types(name), employee:profiles!leave_requests_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.leave_request)
        : Promise.resolve({ data: [] }),
      idsByType.expense.length
        ? supabase
            .from("expenses")
            .select(
              "id, amount, expense_date, description, expense_categories(name), employee:profiles!expenses_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.expense)
        : Promise.resolve({ data: [] }),
      idsByType.offboarding.length
        ? supabase
            .from("offboardings")
            .select(
              "id, exit_type, last_working_day, employee:profiles!offboardings_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.offboarding)
        : Promise.resolve({ data: [] }),
      idsByType.time_entry.length
        ? supabase
            .from("time_entries")
            .select(
              "id, entry_date, hours, description, employee:profiles!time_entries_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.time_entry)
        : Promise.resolve({ data: [] }),
      idsByType.profile_change.length
        ? supabase
            .from("profile_change_requests")
            .select(
              "id, field_name, old_value, new_value, employee:profiles!profile_change_requests_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.profile_change)
        : Promise.resolve({ data: [] }),
      idsByType.employee_request.length
        ? supabase
            .from("employee_requests")
            .select(
              "id, request_type, title, employee:profiles!employee_requests_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.employee_request)
        : Promise.resolve({ data: [] }),
      idsByType.benefit_claim.length
        ? supabase
            .from("benefit_claims")
            .select(
              "id, amount, claim_date, description, benefit_enrollments(benefit_plans(name)), employee:profiles!benefit_claims_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.benefit_claim)
        : Promise.resolve({ data: [] }),
      idsByType.shift_change.length
        ? supabase
            .from("shift_change_requests")
            .select(
              "id, effective_date, current_shift:shifts!shift_change_requests_current_shift_id_fkey(name), requested_shift:shifts!shift_change_requests_requested_shift_id_fkey(name), employee:profiles!shift_change_requests_employee_id_fkey(full_name, email, employee_number)",
            )
            .in("id", idsByType.shift_change)
        : Promise.resolve({ data: [] }),
    ]);

  const employeeLabel = (e: EmployeeRef) => e?.full_name ?? e?.email ?? "Someone";
  const formatDate = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  const rows: PendingApprovalRow[] = [];

  for (const r of leaveRows ?? []) {
    const row = r as unknown as {
      id: string;
      start_date: string;
      end_date: string;
      days_count: number;
      leave_types: { name: string } | null;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "leave_request",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${row.leave_types?.name ?? "Leave"} · ${row.days_count}d · ${formatDate(row.start_date)}–${formatDate(row.end_date)}`,
    });
  }
  for (const r of expenseRows ?? []) {
    const row = r as unknown as {
      id: string;
      amount: number;
      expense_date: string;
      description: string | null;
      expense_categories: { name: string } | null;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "expense",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${row.expense_categories?.name ?? "Expense"} · $${row.amount.toFixed(2)} · ${formatDate(row.expense_date)}`,
    });
  }
  for (const r of offboardingRows ?? []) {
    const row = r as unknown as {
      id: string;
      exit_type: string;
      last_working_day: string;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "offboarding",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${row.exit_type} · Last day ${formatDate(row.last_working_day)}`,
    });
  }
  for (const r of timeEntryRows ?? []) {
    const row = r as unknown as {
      id: string;
      entry_date: string;
      hours: number;
      description: string | null;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "time_entry",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${row.hours}h · ${formatDate(row.entry_date)}${row.description ? ` · ${row.description}` : ""}`,
    });
  }
  for (const r of profileChangeRows ?? []) {
    const row = r as unknown as Pick<
      ProfileChangeRequest,
      "id" | "field_name" | "old_value" | "new_value"
    > & { employee: EmployeeRef };
    const fieldLabel = PROFILE_CHANGE_FIELD_LABELS[row.field_name];
    const oldDisplay = row.old_value ? formatDate(row.old_value) : "—";
    const newDisplay = formatDate(row.new_value);
    rows.push({
      subjectType: "profile_change",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${fieldLabel}: ${oldDisplay} → ${newDisplay}`,
    });
  }
  for (const r of employeeRequestRows ?? []) {
    const row = r as unknown as {
      id: string;
      request_type: keyof typeof EMPLOYEE_REQUEST_TYPE_LABELS;
      title: string;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "employee_request",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${EMPLOYEE_REQUEST_TYPE_LABELS[row.request_type]} · ${row.title}`,
    });
  }
  for (const r of benefitClaimRows ?? []) {
    const row = r as unknown as {
      id: string;
      amount: number;
      claim_date: string;
      description: string | null;
      benefit_enrollments: { benefit_plans: { name: string } | null } | null;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "benefit_claim",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${row.benefit_enrollments?.benefit_plans?.name ?? "Benefit"} · $${row.amount.toFixed(2)} · ${formatDate(row.claim_date)}`,
    });
  }
  for (const r of shiftChangeRows ?? []) {
    const row = r as unknown as {
      id: string;
      effective_date: string;
      current_shift: { name: string } | null;
      requested_shift: { name: string } | null;
      employee: EmployeeRef;
    };
    rows.push({
      subjectType: "shift_change",
      subjectId: row.id,
      employeeName: employeeLabel(row.employee),
      employeeNumber: row.employee?.employee_number ?? null,
      summary: `${row.current_shift?.name ?? "—"} → ${row.requested_shift?.name ?? "—"} · ${formatDate(row.effective_date)}`,
    });
  }

  return (
    <>
      <SiteHeader title={t("/approvals")} />
      <div className="flex-1 p-6">
        <ApprovalsManager rows={rows} />
      </div>
    </>
  );
}
