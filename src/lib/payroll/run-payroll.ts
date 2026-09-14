import {
  addDays,
  calculatePayslip,
  type PayslipComponentInput,
  type RatePeriod,
} from "@/lib/payroll/calculate";
import { computeAttendanceDeductionsForPeriod } from "@/lib/attendance/policy-engine";
import { getCompanyTimezone } from "@/lib/company/timezone";
import { resolveHolidayDatesInRange } from "@/lib/holidays/resolve-holidays";
import { countBusinessDays } from "@/lib/leave/business-days";
import { pickShiftAssignmentPerEmployee, resolveWorkingDays } from "@/lib/shifts/effective-shift";
import type { createClient } from "@/lib/supabase/server";
import type { AttendancePolicy } from "@/lib/types/attendance-policy";
import {
  PAYROLL_ELIGIBLE_STATUSES,
  type SalaryCalculationType,
  type SalaryComponentType,
} from "@/lib/types/payroll";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

// Picks each employee's currently-effective salary structure without
// depending on query order (unlike a first-seen-wins reduction over an
// ORDER BY result, this can't silently break if a query's sort ever
// changes) -- explicitly keeps whichever row has the latest effective_from
// that's still <= asOf. Used for "what's their salary right now" display
// (the Salary Structures list); payroll generation needs the fuller
// history below instead, since a pay period can span a rate change.
export function pickCurrentStructurePerEmployee<
  T extends { employee_id: string; effective_from: string },
>(structures: T[], asOf: string): Map<string, T> {
  const current = new Map<string, T>();
  for (const structure of structures) {
    if (structure.effective_from > asOf) continue;
    const existing = current.get(structure.employee_id);
    if (!existing || structure.effective_from > existing.effective_from) {
      current.set(structure.employee_id, structure);
    }
  }
  return current;
}

type StructureRow = { id: string; employee_id: string; basic_salary: number; effective_from: string };

// Full effective-dated history per employee, ascending by effective_from.
function buildStructureHistoryByEmployee(structures: StructureRow[]): Map<string, StructureRow[]> {
  const history = new Map<string, StructureRow[]>();
  for (const structure of structures) {
    const list = history.get(structure.employee_id) ?? [];
    list.push(structure);
    history.set(structure.employee_id, list);
  }
  for (const list of history.values()) {
    list.sort((a, b) => (a.effective_from < b.effective_from ? -1 : a.effective_from > b.effective_from ? 1 : 0));
  }
  return history;
}

// Splits [employmentStart, periodEnd] into one span per salary_structures
// row effective during it, so a mid-period raise (or a joining date that
// clips the start of employment) is paid at the right rate for the right
// days instead of one rate applied to the whole period. Returns [] if the
// employee has no structure covering any part of the window.
function buildRatePeriodSpans(
  history: StructureRow[],
  employmentStart: string,
  periodEnd: string,
): { start: string; end: string; structure: StructureRow }[] {
  if (history.length === 0 || employmentStart > periodEnd) return [];

  let baseline = -1;
  for (let i = 0; i < history.length; i++) {
    if (history[i].effective_from <= employmentStart) baseline = i;
    else break;
  }

  let cursorIndex = baseline;
  let cursorStart = employmentStart;
  if (baseline === -1) {
    // No structure predates employment start -- the earliest one on
    // record (already filtered to effective_from <= periodEnd by the
    // caller's query) is the earliest they can be paid from.
    cursorIndex = 0;
    cursorStart = history[0].effective_from > employmentStart ? history[0].effective_from : employmentStart;
  }

  // history only ever contains rows with effective_from <= periodEnd (the
  // caller's query already filters that), so every `next` here is
  // guaranteed <= periodEnd -- no need to re-check it.
  const spans: { start: string; end: string; structure: StructureRow }[] = [];
  for (let i = cursorIndex + 1; i < history.length; i++) {
    const next = history[i];
    if (next.effective_from <= cursorStart) continue;
    spans.push({ start: cursorStart, end: addDays(next.effective_from, -1), structure: history[cursorIndex] });
    cursorStart = next.effective_from;
    cursorIndex = i;
  }
  spans.push({ start: cursorStart, end: periodEnd, structure: history[cursorIndex] });
  return spans;
}

function componentsForStructure(
  structureId: string,
  type: SalaryComponentType,
  itemsByStructureId: Map<string, { component_id: string; value: number }[]>,
  componentById: Map<string, { name: string; component_type: SalaryComponentType; calculation_type: SalaryCalculationType }>,
): PayslipComponentInput[] {
  return (itemsByStructureId.get(structureId) ?? [])
    .map((item) => {
      const component = componentById.get(item.component_id);
      if (!component || component.component_type !== type) return null;
      return {
        component_id: item.component_id,
        component_name: component.name,
        component_type: component.component_type,
        calculation_type: component.calculation_type,
        value: item.value,
      };
    })
    .filter((item): item is PayslipComponentInput => item !== null);
}

export type SkippedEmployee = { employeeId: string; name: string; reason: string };

export type GeneratePayslipsResult = {
  generated: number;
  skipped: SkippedEmployee[];
};

type PayslipRow = {
  company_id: string;
  employee_id: string;
  basic_salary: number;
  gross_earnings: number;
  total_deductions: number;
  net_pay: number;
  working_days: number;
  paid_days: number;
  unpaid_leave_days: number;
};
type PayslipItemRow = {
  component_id: string | null;
  component_name: string;
  component_type: SalaryComponentType;
  amount: number;
  loan_installment_id: string | null;
};

export type ComputedPayslips = {
  payslipRows: PayslipRow[];
  itemsByEmployeeId: Map<string, PayslipItemRow[]>;
  skipped: SkippedEmployee[];
};

// Pure computation (plus read-only queries) -- no writes to payslips or
// payslip_items. Kept separate from persistPayslips() so a recompute can
// finish this step, and only touch the existing rows once it's known to
// have succeeded, instead of deleting them up front and risking an empty
// pay run if generation then fails partway through.
export async function computePayslipsForRun(
  supabase: SupabaseServerClient,
  companyId: string,
  periodStart: string,
  periodEnd: string,
): Promise<ComputedPayslips> {
  const [
    { data: employees },
    { data: shifts },
    { data: departments },
    { data: holidays },
    { data: structures },
    { data: components },
    { data: leaveTypes },
    { data: dueInstallments },
    { data: shiftAssignments },
    { data: attendancePolicies },
    { data: attendanceRows },
    companyTimezone,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, shift_id, branch_id, department_id, joining_date")
      .eq("company_id", companyId)
      .in("employee_status", PAYROLL_ELIGIBLE_STATUSES),
    supabase.from("shifts").select("id, start_time, end_time, grace_minutes, working_days").eq("company_id", companyId),
    supabase.from("departments").select("id, default_shift_id").eq("company_id", companyId),
    supabase
      .from("holidays")
      .select("date, is_recurring, branch_id, department_id")
      .eq("company_id", companyId),
    supabase
      .from("salary_structures")
      .select("id, employee_id, basic_salary, effective_from")
      .eq("company_id", companyId)
      .lte("effective_from", periodEnd),
    supabase
      .from("salary_components")
      .select("id, name, component_type, calculation_type")
      .eq("company_id", companyId),
    supabase.from("leave_types").select("id").eq("company_id", companyId).eq("is_paid", false),
    // Pending installments due by this period's end, for active loans only
    // -- these become extra deduction lines below (see extraDeductionsByEmployee).
    // Never mutated here; only finalizePayRun locks them in as 'deducted'.
    supabase
      .from("loan_installments")
      .select(
        "id, installment_number, amount, employee_loans!inner(employee_id, company_id, status, installment_count)",
      )
      .eq("status", "pending")
      .lte("due_date", periodEnd)
      .eq("employee_loans.company_id", companyId)
      .eq("employee_loans.status", "active"),
    // Shift assignment history: resolved as of periodEnd for the
    // working-days calculation below. Mid-period shift changes are a known,
    // documented limitation (same class as a mid-period salary change's
    // handling elsewhere) -- resolving per-span would change existing
    // payroll output for reasons unrelated to this feature.
    supabase
      .from("employee_shift_assignments")
      .select("employee_id, shift_id, effective_from")
      .eq("company_id", companyId)
      .lte("effective_from", periodEnd),
    supabase.from("attendance_policies").select("*").eq("company_id", companyId),
    supabase
      .from("attendance")
      .select("employee_id, date, check_in, status")
      .eq("company_id", companyId)
      .gte("date", periodStart)
      .lte("date", periodEnd),
    getCompanyTimezone(supabase, companyId),
  ]);

  const skipped: SkippedEmployee[] = [];
  if (!employees || employees.length === 0) {
    return { payslipRows: [], itemsByEmployeeId: new Map(), skipped: [] };
  }

  const shiftWorkingDays = new Map<string, number[]>(
    (shifts ?? []).map((s) => [s.id, s.working_days as number[]]),
  );
  const departmentDefaultShift = new Map<string, string | null>(
    (departments ?? []).map((d) => [d.id, d.default_shift_id]),
  );
  const shiftsById = new Map(
    (shifts ?? []).map((s) => [
      s.id,
      { id: s.id, start_time: s.start_time, end_time: s.end_time, grace_minutes: s.grace_minutes, working_days: s.working_days as number[] },
    ]),
  );
  const currentAssignments = pickShiftAssignmentPerEmployee(shiftAssignments ?? [], periodEnd);

  // Per-employee, per-date shift resolution for the attendance-deduction
  // engine (Module D's correctness rule: the shift effective ON THAT
  // ATTENDANCE DATE, not "current"). A pay period normally spans at most
  // one or two assignment rows per employee, so a linear scan per lookup
  // is cheap.
  const assignmentsByEmployee = new Map<string, { shift_id: string | null; effective_from: string }[]>();
  for (const a of shiftAssignments ?? []) {
    const list = assignmentsByEmployee.get(a.employee_id) ?? [];
    list.push(a);
    assignmentsByEmployee.set(a.employee_id, list);
  }
  for (const list of assignmentsByEmployee.values()) {
    list.sort((a, b) => (a.effective_from < b.effective_from ? -1 : a.effective_from > b.effective_from ? 1 : 0));
  }
  const fallbackShiftIdByEmployee = new Map((employees ?? []).map((e) => [e.id, e.shift_id]));
  const departmentIdByEmployee = new Map((employees ?? []).map((e) => [e.id, e.department_id]));
  function resolveShiftIdForDate(employeeId: string, date: string): string | null {
    const list = assignmentsByEmployee.get(employeeId);
    let shiftId: string | null = null;
    let found = false;
    if (list) {
      for (const a of list) {
        if (a.effective_from > date) break;
        shiftId = a.shift_id;
        found = true;
      }
    }
    if (!found) shiftId = fallbackShiftIdByEmployee.get(employeeId) ?? null;
    if (!shiftId) {
      const deptId = departmentIdByEmployee.get(employeeId);
      shiftId = deptId ? (departmentDefaultShift.get(deptId) ?? null) : null;
    }
    return shiftId;
  }

  const structureHistory = buildStructureHistoryByEmployee((structures ?? []) as StructureRow[]);
  const structureIds = (structures ?? []).map((s) => s.id);
  const unpaidLeaveTypeIds = (leaveTypes ?? []).map((t) => t.id);

  const [{ data: structureItems }, { data: leaveRequests }] = await Promise.all([
    structureIds.length > 0
      ? supabase
          .from("salary_structure_items")
          .select("salary_structure_id, component_id, value")
          .in("salary_structure_id", structureIds)
      : Promise.resolve({ data: [] as { salary_structure_id: string; component_id: string; value: number }[] }),
    unpaidLeaveTypeIds.length > 0
      ? supabase
          .from("leave_requests")
          .select("employee_id, start_date, end_date")
          .eq("company_id", companyId)
          .eq("status", "approved")
          .in("leave_type_id", unpaidLeaveTypeIds)
          .lte("start_date", periodEnd)
          .gte("end_date", periodStart)
      : Promise.resolve({ data: [] as { employee_id: string; start_date: string; end_date: string }[] }),
  ]);

  const itemsByStructureId = new Map<string, { component_id: string; value: number }[]>();
  for (const item of structureItems ?? []) {
    const list = itemsByStructureId.get(item.salary_structure_id) ?? [];
    list.push({ component_id: item.component_id, value: item.value });
    itemsByStructureId.set(item.salary_structure_id, list);
  }

  const componentById = new Map<
    string,
    { name: string; component_type: SalaryComponentType; calculation_type: SalaryCalculationType }
  >((components ?? []).map((c) => [c.id, c]));

  const unpaidRangesByEmployee = new Map<string, { start_date: string; end_date: string }[]>();
  for (const request of leaveRequests ?? []) {
    const list = unpaidRangesByEmployee.get(request.employee_id) ?? [];
    list.push({ start_date: request.start_date, end_date: request.end_date });
    unpaidRangesByEmployee.set(request.employee_id, list);
  }

  // Grouped per employee -- more than one installment can be due at once
  // if a prior period had no pay run, so each becomes its own line rather
  // than being collapsed into a single lump sum. `ref` is null for a late
  // deduction (added below) since it has no loan_installments row to trace
  // back to.
  const extraDeductionsByEmployee = new Map<string, { label: string; amount: number; ref: string | null }[]>();
  for (const installment of (dueInstallments ?? []) as unknown as {
    id: string;
    installment_number: number;
    amount: number;
    // A many-to-one embed (many installments -> one loan) comes back as a
    // single object from PostgREST, not an array -- confirmed live (an
    // earlier `[0]` here read undefined and crashed payroll generation).
    employee_loans: { employee_id: string; installment_count: number };
  }[]) {
    const loan = installment.employee_loans;
    const employeeId = loan.employee_id;
    const list = extraDeductionsByEmployee.get(employeeId) ?? [];
    list.push({
      label: `Loan repayment (installment ${installment.installment_number} of ${loan.installment_count})`,
      amount: installment.amount,
      ref: installment.id,
    });
    extraDeductionsByEmployee.set(employeeId, list);
  }

  // Approximate daily rate per employee for the late/half-day deduction
  // engine below: the salary structure effective as of periodEnd (ignoring
  // a mid-period raise, the same simplification the "resolve shift as of
  // periodEnd" choice above already makes) divided by this employee's own
  // working-day count for the period. An employee with no structure gets
  // no rate and therefore no deduction -- they're skipped from payroll
  // entirely below anyway, so there's nothing to deduct from.
  const currentStructureByEmployee = pickCurrentStructurePerEmployee(
    (structures ?? []) as StructureRow[],
    periodEnd,
  );
  const dailyRateByEmployee = new Map<string, number>();
  for (const employee of employees) {
    const structure = currentStructureByEmployee.get(employee.id);
    if (!structure) continue;
    const employeeWorkingDays = resolveWorkingDays(employee, shiftWorkingDays, departmentDefaultShift, currentAssignments);
    const employeeHolidayDates = resolveHolidayDatesInRange(holidays ?? [], periodStart, periodEnd, {
      branch_id: employee.branch_id,
      department_id: employee.department_id,
    });
    const employeeTotalWorkingDays = countBusinessDays(periodStart, periodEnd, employeeHolidayDates, employeeWorkingDays);
    if (employeeTotalWorkingDays > 0) {
      dailyRateByEmployee.set(employee.id, structure.basic_salary / employeeTotalWorkingDays);
    }
  }

  const attendanceDeductions = computeAttendanceDeductionsForPeriod({
    attendanceRows: attendanceRows ?? [],
    resolveShiftId: resolveShiftIdForDate,
    shiftsById,
    policies: (attendancePolicies ?? []) as AttendancePolicy[],
    companyTimezone,
    dailyRateByEmployee,
  });
  for (const [employeeId, amount] of attendanceDeductions) {
    if (amount <= 0) continue;
    const list = extraDeductionsByEmployee.get(employeeId) ?? [];
    list.push({ label: "Late Deduction", amount, ref: null });
    extraDeductionsByEmployee.set(employeeId, list);
  }

  const payslipRows: PayslipRow[] = [];
  const itemsByEmployeeId = new Map<string, PayslipItemRow[]>();

  for (const employee of employees) {
    const name = employee.full_name ?? employee.email;
    const history = structureHistory.get(employee.id) ?? [];
    if (history.length === 0) {
      skipped.push({ employeeId: employee.id, name, reason: "No salary structure set" });
      continue;
    }

    // A joining date inside the period clips how much of it they were
    // actually employed for, rather than paying a full period for days
    // before they started.
    const employmentStart =
      employee.joining_date && employee.joining_date > periodStart ? employee.joining_date : periodStart;
    if (employmentStart > periodEnd) {
      skipped.push({ employeeId: employee.id, name, reason: "Not yet employed during this period" });
      continue;
    }

    const spans = buildRatePeriodSpans(history, employmentStart, periodEnd);
    if (spans.length === 0) {
      skipped.push({ employeeId: employee.id, name, reason: "No salary structure set" });
      continue;
    }

    const workingDays = resolveWorkingDays(employee, shiftWorkingDays, departmentDefaultShift, currentAssignments);
    const holidayDates = resolveHolidayDatesInRange(holidays ?? [], periodStart, periodEnd, {
      branch_id: employee.branch_id,
      department_id: employee.department_id,
    });

    const ratePeriods: RatePeriod[] = spans.map((span) => ({
      start: span.start,
      end: span.end,
      basicSalary: span.structure.basic_salary,
      earningComponents: componentsForStructure(span.structure.id, "earning", itemsByStructureId, componentById),
    }));
    const deductionComponents = componentsForStructure(
      spans[spans.length - 1].structure.id,
      "deduction",
      itemsByStructureId,
      componentById,
    );

    const result = calculatePayslip({
      periodStart,
      periodEnd,
      ratePeriods,
      deductionComponents,
      workingDays,
      holidayDates,
      unpaidLeaveRanges: unpaidRangesByEmployee.get(employee.id) ?? [],
      extraDeductions: extraDeductionsByEmployee.get(employee.id) ?? [],
    });

    if (!result) {
      skipped.push({ employeeId: employee.id, name, reason: "No working days in this period" });
      continue;
    }

    payslipRows.push({
      company_id: companyId,
      employee_id: employee.id,
      basic_salary: result.basicSalary,
      gross_earnings: result.grossEarnings,
      total_deductions: result.totalDeductions,
      net_pay: result.netPay,
      working_days: result.workingDays,
      paid_days: result.paidDays,
      unpaid_leave_days: result.unpaidLeaveDays,
    });
    itemsByEmployeeId.set(employee.id, result.items);
  }

  return { payslipRows, itemsByEmployeeId, skipped };
}

// Writes already-computed payslips (see computePayslipsForRun) for a pay
// run. Does one insert-and-return instead of inserting then re-querying by
// pay_run_id to recover generated ids.
export async function persistPayslips(
  supabase: SupabaseServerClient,
  payRunId: string,
  computed: ComputedPayslips,
): Promise<GeneratePayslipsResult> {
  const { payslipRows, itemsByEmployeeId, skipped } = computed;
  if (payslipRows.length === 0) {
    return { generated: 0, skipped };
  }

  const { data: insertedPayslips, error: payslipsError } = await supabase
    .from("payslips")
    .insert(payslipRows.map((row) => ({ ...row, pay_run_id: payRunId })))
    .select("id, employee_id");
  if (payslipsError) throw new Error(payslipsError.message);

  const payslipIdByEmployee = new Map<string, string>(
    (insertedPayslips ?? []).map((p) => [p.employee_id, p.id]),
  );

  const payslipItemRows = Array.from(itemsByEmployeeId.entries()).flatMap(([employeeId, items]) => {
    const payslipId = payslipIdByEmployee.get(employeeId);
    if (!payslipId) return [];
    return items.map((item) => ({
      payslip_id: payslipId,
      component_id: item.component_id,
      component_name: item.component_name,
      component_type: item.component_type,
      amount: item.amount,
      loan_installment_id: item.loan_installment_id,
    }));
  });

  if (payslipItemRows.length > 0) {
    const { error: itemsError } = await supabase.from("payslip_items").insert(payslipItemRows);
    if (itemsError) throw new Error(itemsError.message);
  }

  return { generated: payslipRows.length, skipped };
}

// Computes and inserts one payslip (+ line items) per eligible employee for
// a brand-new draft pay run, where there are no existing payslips to worry
// about. A recompute on an existing run should call computePayslipsForRun
// first and only delete+persistPayslips once that succeeds -- see
// recomputePayRun in payroll/runs/[id]/actions.ts.
export async function generatePayslipsForRun(
  supabase: SupabaseServerClient,
  companyId: string,
  payRunId: string,
  periodStart: string,
  periodEnd: string,
): Promise<GeneratePayslipsResult> {
  const computed = await computePayslipsForRun(supabase, companyId, periodStart, periodEnd);
  return persistPayslips(supabase, payRunId, computed);
}
