import { computeWorkedMinutes } from "@/lib/types/attendance";
import type { AttendanceStatus } from "@/lib/types/attendance";
import { CANDIDATE_STATUS_LABELS, CANDIDATE_STATUS_VALUES } from "@/lib/types/recruitment";
import type { CandidateStatus } from "@/lib/types/recruitment";
import {
  EMPLOYEE_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
} from "@/lib/types/employee";
import type { EmployeeStatus, EmploymentType } from "@/lib/types/employee";
import type { PayRunStatus } from "@/lib/types/payroll";
import { createClient } from "@/lib/supabase/server";

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function titleCase(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// ---------- Employee Reports ----------

export type EmployeeReportData = {
  windowDays: number;
  totalEmployees: number;
  newHires: number;
  terminations: number;
  resignations: number;
  turnoverRate: number;
  statusBreakdown: { status: EmployeeStatus; label: string; count: number }[];
  employmentTypeBreakdown: { label: string; count: number }[];
  departmentHeadcount: { id: string; name: string; count: number }[];
  genderBreakdown: { label: string; count: number }[];
};

export async function getEmployeeReportData(
  companyId: string,
  windowDays: number,
): Promise<EmployeeReportData> {
  const supabase = await createClient();
  const windowStart = toDateStr(new Date(Date.now() - windowDays * 86_400_000));

  const [{ data: profiles }, { data: departments }, { data: offboardings }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, employee_status, employment_type, department_id, gender, joining_date")
      .eq("company_id", companyId)
      .returns<
        {
          id: string;
          employee_status: EmployeeStatus;
          employment_type: EmploymentType | null;
          department_id: string | null;
          gender: string | null;
          joining_date: string | null;
        }[]
      >(),
    supabase.from("departments").select("id, name").eq("company_id", companyId),
    supabase
      .from("offboardings")
      .select("exit_type, last_working_day")
      .eq("company_id", companyId)
      .eq("status", "completed")
      .gte("last_working_day", windowStart)
      .returns<{ exit_type: "resignation" | "termination" | "retirement"; last_working_day: string }[]>(),
  ]);

  const rows = profiles ?? [];
  const departmentNames = new Map((departments ?? []).map((d) => [d.id, d.name]));

  const newHires = rows.filter((r) => r.joining_date && r.joining_date >= windowStart).length;
  const terminations = (offboardings ?? []).filter((o) => o.exit_type === "termination").length;
  const resignations = (offboardings ?? []).filter((o) => o.exit_type === "resignation").length;
  const turnoverRate =
    rows.length > 0 ? Math.round(((terminations + resignations) / rows.length) * 1000) / 10 : 0;

  const statusCounts = new Map<EmployeeStatus, number>();
  const employmentTypeCounts = new Map<string, number>();
  const departmentCounts = new Map<string, number>();
  const genderCounts = new Map<string, number>();

  for (const r of rows) {
    statusCounts.set(r.employee_status, (statusCounts.get(r.employee_status) ?? 0) + 1);

    const typeLabel = r.employment_type ? EMPLOYMENT_TYPE_LABELS[r.employment_type] : "Not specified";
    employmentTypeCounts.set(typeLabel, (employmentTypeCounts.get(typeLabel) ?? 0) + 1);

    if (r.employee_status === "active" || r.employee_status === "probation") {
      const deptId = r.department_id ?? "__unassigned__";
      departmentCounts.set(deptId, (departmentCounts.get(deptId) ?? 0) + 1);
    }

    const genderLabel = r.gender && r.gender.trim() ? titleCase(r.gender) : "Not specified";
    genderCounts.set(genderLabel, (genderCounts.get(genderLabel) ?? 0) + 1);
  }

  return {
    windowDays,
    totalEmployees: rows.length,
    newHires,
    terminations,
    resignations,
    turnoverRate,
    statusBreakdown: (Object.keys(EMPLOYEE_STATUS_LABELS) as EmployeeStatus[])
      .map((status) => ({ status, label: EMPLOYEE_STATUS_LABELS[status], count: statusCounts.get(status) ?? 0 }))
      .filter((r) => r.count > 0),
    employmentTypeBreakdown: Array.from(employmentTypeCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    departmentHeadcount: Array.from(departmentCounts.entries())
      .map(([id, count]) => ({
        id,
        name: id === "__unassigned__" ? "Unassigned" : (departmentNames.get(id) ?? "Unknown"),
        count,
      }))
      .sort((a, b) => b.count - a.count),
    genderBreakdown: Array.from(genderCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
  };
}

// ---------- Attendance Reports ----------

export type AttendanceReportData = {
  windowDays: number;
  totalRecords: number;
  presentRate: number;
  statusBreakdown: { status: AttendanceStatus; label: string; count: number; percent: number }[];
  todayBreakdown: { status: AttendanceStatus; label: string; count: number }[];
  totalWorkedHours: number;
  topAttendanceIssues: { employeeId: string; name: string; absentDays: number; lateDays: number }[];
};

const ATTENDANCE_STATUS_LABELS_LOCAL: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  half_day: "Half day",
  holiday: "Holiday",
  weekend: "Weekend",
  leave: "Leave",
  work_from_home: "Work from home",
  business_trip: "Business trip",
};

export async function getAttendanceReportData(
  companyId: string,
  windowDays: number,
): Promise<AttendanceReportData> {
  const supabase = await createClient();
  const today = toDateStr(new Date());
  const windowStart = toDateStr(new Date(Date.now() - windowDays * 86_400_000));

  const [{ data: attendance }, { data: profiles }] = await Promise.all([
    supabase
      .from("attendance")
      .select("employee_id, date, status, check_in, check_out, break_start, break_end")
      .eq("company_id", companyId)
      .gte("date", windowStart)
      .lte("date", today)
      .returns<
        {
          employee_id: string;
          date: string;
          status: AttendanceStatus;
          check_in: string | null;
          check_out: string | null;
          break_start: string | null;
          break_end: string | null;
        }[]
      >(),
    supabase.from("profiles").select("id, full_name, email").eq("company_id", companyId),
  ]);

  const rows = attendance ?? [];
  const names = new Map((profiles ?? []).map((p) => [p.id, p.full_name ?? p.email]));

  const statusCounts = new Map<AttendanceStatus, number>();
  const todayCounts = new Map<AttendanceStatus, number>();
  const issuesByEmployee = new Map<string, { absentDays: number; lateDays: number }>();
  let totalWorkedMinutes = 0;

  for (const r of rows) {
    statusCounts.set(r.status, (statusCounts.get(r.status) ?? 0) + 1);
    if (r.date === today) {
      todayCounts.set(r.status, (todayCounts.get(r.status) ?? 0) + 1);
    }

    const minutes = computeWorkedMinutes(r);
    if (minutes !== null) totalWorkedMinutes += minutes;

    if (r.status === "absent" || r.status === "late") {
      const existing = issuesByEmployee.get(r.employee_id) ?? { absentDays: 0, lateDays: 0 };
      if (r.status === "absent") existing.absentDays += 1;
      else existing.lateDays += 1;
      issuesByEmployee.set(r.employee_id, existing);
    }
  }

  const totalRecords = rows.length;
  const presentCount = statusCounts.get("present") ?? 0;
  const presentRate = totalRecords > 0 ? Math.round((presentCount / totalRecords) * 1000) / 10 : 0;

  return {
    windowDays,
    totalRecords,
    presentRate,
    statusBreakdown: (Object.keys(ATTENDANCE_STATUS_LABELS_LOCAL) as AttendanceStatus[])
      .map((status) => {
        const count = statusCounts.get(status) ?? 0;
        return {
          status,
          label: ATTENDANCE_STATUS_LABELS_LOCAL[status],
          count,
          percent: totalRecords > 0 ? Math.round((count / totalRecords) * 1000) / 10 : 0,
        };
      })
      .filter((r) => r.count > 0),
    todayBreakdown: (Object.keys(ATTENDANCE_STATUS_LABELS_LOCAL) as AttendanceStatus[])
      .map((status) => ({ status, label: ATTENDANCE_STATUS_LABELS_LOCAL[status], count: todayCounts.get(status) ?? 0 }))
      .filter((r) => r.count > 0),
    totalWorkedHours: Math.round((totalWorkedMinutes / 60) * 10) / 10,
    topAttendanceIssues: Array.from(issuesByEmployee.entries())
      .map(([employeeId, v]) => ({ employeeId, name: names.get(employeeId) ?? "Unknown", ...v }))
      .sort((a, b) => b.absentDays + b.lateDays - (a.absentDays + a.lateDays))
      .slice(0, 10),
  };
}

// ---------- Leave Reports ----------

export type LeaveReportData = {
  year: number;
  usageByType: { leaveTypeId: string; name: string; totalDaysUsed: number }[];
  balances: {
    employeeId: string;
    employeeName: string;
    leaveType: string;
    allocated: number;
    used: number;
    remaining: number;
  }[];
  departmentLeave: { id: string; name: string; totalDaysUsed: number }[];
  monthlyTrend: { month: string; totalDaysUsed: number }[];
};

export async function getLeaveReportData(companyId: string, year: number): Promise<LeaveReportData> {
  const supabase = await createClient();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const sixMonthsAgo = toDateStr(new Date(Date.now() - 180 * 86_400_000));

  const [
    { data: leaveTypes },
    { data: leaveBalances },
    { data: approvedInYear },
    { data: approvedInTrendWindow },
    { data: profiles },
    { data: departments },
  ] = await Promise.all([
    supabase.from("leave_types").select("id, name").eq("company_id", companyId),
    supabase
      .from("leave_balances")
      .select("employee_id, leave_type_id, allocated_days")
      .eq("company_id", companyId)
      .eq("year", year),
    supabase
      .from("leave_requests")
      .select("employee_id, leave_type_id, start_date, days_count")
      .eq("company_id", companyId)
      .eq("status", "approved")
      .gte("start_date", yearStart)
      .lte("start_date", yearEnd),
    supabase
      .from("leave_requests")
      .select("start_date, days_count")
      .eq("company_id", companyId)
      .eq("status", "approved")
      .gte("start_date", sixMonthsAgo),
    supabase.from("profiles").select("id, full_name, email, department_id").eq("company_id", companyId),
    supabase.from("departments").select("id, name").eq("company_id", companyId),
  ]);

  const typeNames = new Map((leaveTypes ?? []).map((t) => [t.id, t.name]));
  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, { name: p.full_name ?? p.email, departmentId: p.department_id }]),
  );
  const departmentNames = new Map((departments ?? []).map((d) => [d.id, d.name]));

  const usedByEmployeeType = new Map<string, number>();
  const usedByType = new Map<string, number>();
  const usedByDepartment = new Map<string, number>();

  for (const req of approvedInYear ?? []) {
    const key = `${req.employee_id}::${req.leave_type_id}`;
    usedByEmployeeType.set(key, (usedByEmployeeType.get(key) ?? 0) + req.days_count);
    usedByType.set(req.leave_type_id, (usedByType.get(req.leave_type_id) ?? 0) + req.days_count);

    const deptId = profileMap.get(req.employee_id)?.departmentId ?? "__unassigned__";
    usedByDepartment.set(deptId, (usedByDepartment.get(deptId) ?? 0) + req.days_count);
  }

  const monthlyMap = new Map<string, number>();
  for (const req of approvedInTrendWindow ?? []) {
    const month = req.start_date.slice(0, 7);
    monthlyMap.set(month, (monthlyMap.get(month) ?? 0) + req.days_count);
  }

  return {
    year,
    usageByType: (leaveTypes ?? [])
      .map((t) => ({ leaveTypeId: t.id, name: t.name, totalDaysUsed: usedByType.get(t.id) ?? 0 }))
      .sort((a, b) => b.totalDaysUsed - a.totalDaysUsed),
    balances: (leaveBalances ?? [])
      .map((b) => {
        const key = `${b.employee_id}::${b.leave_type_id}`;
        const used = usedByEmployeeType.get(key) ?? 0;
        return {
          employeeId: b.employee_id,
          employeeName: profileMap.get(b.employee_id)?.name ?? "Unknown",
          leaveType: typeNames.get(b.leave_type_id) ?? "Unknown",
          allocated: b.allocated_days,
          used,
          remaining: b.allocated_days - used,
        };
      })
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName)),
    departmentLeave: Array.from(usedByDepartment.entries())
      .map(([id, totalDaysUsed]) => ({
        id,
        name: id === "__unassigned__" ? "Unassigned" : (departmentNames.get(id) ?? "Unknown"),
        totalDaysUsed,
      }))
      .sort((a, b) => b.totalDaysUsed - a.totalDaysUsed),
    monthlyTrend: Array.from(monthlyMap.entries())
      .map(([month, totalDaysUsed]) => ({ month, totalDaysUsed }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  };
}

// ---------- Payroll Reports ----------

export type PayrollReportData = {
  payRunOptions: { id: string; label: string; status: PayRunStatus }[];
  selectedPayRun: { id: string; periodStart: string; periodEnd: string; status: PayRunStatus } | null;
  grossEarningsTotal: number;
  totalDeductionsTotal: number;
  netPayTotal: number;
  payslipCount: number;
  earningsBreakdown: { componentName: string; total: number }[];
  deductionsBreakdown: { componentName: string; total: number }[];
  departmentPayroll: { id: string; name: string; totalNetPay: number }[];
  runsTrend: { id: string; periodLabel: string; status: PayRunStatus; totalNetPay: number }[];
};

function periodLabel(start: string, end: string): string {
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const year = new Date(`${end}T00:00:00`).getFullYear();
  return `${fmt(start)} – ${fmt(end)}, ${year}`;
}

export async function getPayrollReportData(
  companyId: string,
  payRunId: string | undefined,
): Promise<PayrollReportData> {
  const supabase = await createClient();

  const { data: payRuns } = await supabase
    .from("pay_runs")
    .select("id, period_start, period_end, status")
    .eq("company_id", companyId)
    .order("period_start", { ascending: false })
    .limit(24)
    .returns<{ id: string; period_start: string; period_end: string; status: PayRunStatus }[]>();

  const runs = payRuns ?? [];
  const selected =
    (payRunId ? runs.find((r) => r.id === payRunId) : undefined) ??
    runs.find((r) => r.status !== "draft") ??
    runs[0] ??
    null;

  const payRunOptions = runs.map((r) => ({
    id: r.id,
    label: `${periodLabel(r.period_start, r.period_end)} (${r.status})`,
    status: r.status,
  }));

  const [{ data: profiles }, { data: departments }] = await Promise.all([
    supabase.from("profiles").select("id, department_id").eq("company_id", companyId),
    supabase.from("departments").select("id, name").eq("company_id", companyId),
  ]);
  const departmentIdByEmployee = new Map((profiles ?? []).map((p) => [p.id, p.department_id]));
  const departmentNames = new Map((departments ?? []).map((d) => [d.id, d.name]));

  let grossEarningsTotal = 0;
  let totalDeductionsTotal = 0;
  let netPayTotal = 0;
  let payslipCount = 0;
  const earningsMap = new Map<string, number>();
  const deductionsMap = new Map<string, number>();
  const departmentPayrollMap = new Map<string, number>();

  if (selected) {
    const { data: payslips } = await supabase
      .from("payslips")
      .select("id, employee_id, gross_earnings, total_deductions, net_pay")
      .eq("pay_run_id", selected.id)
      .returns<{ id: string; employee_id: string; gross_earnings: number; total_deductions: number; net_pay: number }[]>();

    for (const p of payslips ?? []) {
      grossEarningsTotal += p.gross_earnings;
      totalDeductionsTotal += p.total_deductions;
      netPayTotal += p.net_pay;
      payslipCount += 1;
      const deptId = departmentIdByEmployee.get(p.employee_id) ?? "__unassigned__";
      departmentPayrollMap.set(deptId, (departmentPayrollMap.get(deptId) ?? 0) + p.net_pay);
    }

    const payslipIds = (payslips ?? []).map((p) => p.id);
    if (payslipIds.length > 0) {
      const { data: items } = await supabase
        .from("payslip_items")
        .select("payslip_id, component_name, component_type, amount")
        .in("payslip_id", payslipIds)
        .returns<{ payslip_id: string; component_name: string; component_type: "earning" | "deduction"; amount: number }[]>();

      for (const item of items ?? []) {
        const map = item.component_type === "earning" ? earningsMap : deductionsMap;
        map.set(item.component_name, (map.get(item.component_name) ?? 0) + item.amount);
      }
    }
  }

  const runIds = runs.map((r) => r.id);
  const runsTrend: PayrollReportData["runsTrend"] = [];
  if (runIds.length > 0) {
    const { data: allPayslips } = await supabase
      .from("payslips")
      .select("pay_run_id, net_pay")
      .in("pay_run_id", runIds)
      .returns<{ pay_run_id: string; net_pay: number }[]>();

    const netByRun = new Map<string, number>();
    for (const p of allPayslips ?? []) {
      netByRun.set(p.pay_run_id, (netByRun.get(p.pay_run_id) ?? 0) + p.net_pay);
    }

    for (const r of runs) {
      runsTrend.push({
        id: r.id,
        periodLabel: periodLabel(r.period_start, r.period_end),
        status: r.status,
        totalNetPay: netByRun.get(r.id) ?? 0,
      });
    }
    runsTrend.reverse();
  }

  return {
    payRunOptions,
    selectedPayRun: selected
      ? { id: selected.id, periodStart: selected.period_start, periodEnd: selected.period_end, status: selected.status }
      : null,
    grossEarningsTotal,
    totalDeductionsTotal,
    netPayTotal,
    payslipCount,
    earningsBreakdown: Array.from(earningsMap.entries())
      .map(([componentName, total]) => ({ componentName, total }))
      .sort((a, b) => b.total - a.total),
    deductionsBreakdown: Array.from(deductionsMap.entries())
      .map(([componentName, total]) => ({ componentName, total }))
      .sort((a, b) => b.total - a.total),
    departmentPayroll: Array.from(departmentPayrollMap.entries())
      .map(([id, totalNetPay]) => ({
        id,
        name: id === "__unassigned__" ? "Unassigned" : (departmentNames.get(id) ?? "Unknown"),
        totalNetPay,
      }))
      .sort((a, b) => b.totalNetPay - a.totalNetPay),
    runsTrend,
  };
}

// ---------- Recruitment Reports ----------

export type RecruitmentReportData = {
  openPositions: {
    id: string;
    title: string;
    departmentName: string;
    location: string | null;
    employmentTypeLabel: string | null;
    hiringManagerName: string | null;
  }[];
  openPositionsCount: number;
  totalCandidates: number;
  hiredCount: number;
  hiringRate: number;
  funnel: { status: CandidateStatus; label: string; count: number }[];
  sourceBreakdown: { source: string; count: number }[];
  avgTimeToHireDays: number | null;
};

export async function getRecruitmentReportData(companyId: string): Promise<RecruitmentReportData> {
  const supabase = await createClient();

  const [{ data: positions }, { data: candidates }, { data: departments }, { data: profiles }] = await Promise.all([
    supabase
      .from("job_positions")
      .select("id, title, department_id, location, employment_type, hiring_manager_id, is_active")
      .eq("company_id", companyId)
      .returns<
        {
          id: string;
          title: string;
          department_id: string | null;
          location: string | null;
          employment_type: EmploymentType | null;
          hiring_manager_id: string | null;
          is_active: boolean;
        }[]
      >(),
    supabase
      .from("candidates")
      .select("id, status, source, created_at, updated_at")
      .eq("company_id", companyId)
      .returns<{ id: string; status: CandidateStatus; source: string | null; created_at: string; updated_at: string }[]>(),
    supabase.from("departments").select("id, name").eq("company_id", companyId),
    supabase.from("profiles").select("id, full_name, email").eq("company_id", companyId),
  ]);

  const departmentNames = new Map((departments ?? []).map((d) => [d.id, d.name]));
  const profileNames = new Map((profiles ?? []).map((p) => [p.id, p.full_name ?? p.email]));

  const openPositions = (positions ?? [])
    .filter((p) => p.is_active)
    .map((p) => ({
      id: p.id,
      title: p.title,
      departmentName: p.department_id ? (departmentNames.get(p.department_id) ?? "Unknown") : "Unassigned",
      location: p.location,
      employmentTypeLabel: p.employment_type ? EMPLOYMENT_TYPE_LABELS[p.employment_type] : null,
      hiringManagerName: p.hiring_manager_id ? (profileNames.get(p.hiring_manager_id) ?? "Unknown") : null,
    }));

  const candidateRows = candidates ?? [];
  const funnelCounts = new Map<CandidateStatus, number>();
  const sourceCounts = new Map<string, number>();
  let hireDaySum = 0;
  let hireCount = 0;

  for (const c of candidateRows) {
    funnelCounts.set(c.status, (funnelCounts.get(c.status) ?? 0) + 1);
    const sourceLabel = c.source && c.source.trim() ? titleCase(c.source) : "Not specified";
    sourceCounts.set(sourceLabel, (sourceCounts.get(sourceLabel) ?? 0) + 1);
    if (c.status === "hired") {
      const days = (new Date(c.updated_at).getTime() - new Date(c.created_at).getTime()) / 86_400_000;
      hireDaySum += days;
      hireCount += 1;
    }
  }

  return {
    openPositions,
    openPositionsCount: openPositions.length,
    totalCandidates: candidateRows.length,
    hiredCount: hireCount,
    hiringRate: candidateRows.length > 0 ? Math.round((hireCount / candidateRows.length) * 1000) / 10 : 0,
    funnel: CANDIDATE_STATUS_VALUES.map((status) => ({
      status,
      label: CANDIDATE_STATUS_LABELS[status],
      count: funnelCounts.get(status) ?? 0,
    })),
    sourceBreakdown: Array.from(sourceCounts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    avgTimeToHireDays: hireCount > 0 ? Math.round((hireDaySum / hireCount) * 10) / 10 : null,
  };
}
