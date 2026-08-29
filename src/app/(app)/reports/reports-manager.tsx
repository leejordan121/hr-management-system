"use client";

import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { StatCard } from "@/components/dashboard/stat-card";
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
import type {
  AttendanceReportData,
  EmployeeReportData,
  LeaveReportData,
  PayrollReportData,
  RecruitmentReportData,
} from "@/lib/reports/queries";
import { Briefcase, Wallet } from "lucide-react";

function currentYearOptions(selectedYear: number): Record<string, string> {
  const thisYear = new Date().getFullYear();
  const years = new Set([thisYear, thisYear - 1, thisYear - 2, selectedYear]);
  const options: Record<string, string> = {};
  for (const y of Array.from(years).sort((a, b) => b - a)) options[String(y)] = String(y);
  return options;
}

function money(n: number): string {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function useParamNavigation() {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.push(`/reports?${params.toString()}`);
  };
}

export function ReportsManager({
  windowDays,
  year,
  employeeReport,
  attendanceReport,
  leaveReport,
  payrollReport,
  recruitmentReport,
}: {
  windowDays: number;
  year: number;
  employeeReport: EmployeeReportData;
  attendanceReport: AttendanceReportData;
  leaveReport: LeaveReportData;
  payrollReport: PayrollReportData;
  recruitmentReport: RecruitmentReportData;
}) {
  const t = useTranslations("modules.reports.tabs");
  const tr = useTranslations("modules.reports");
  const setParam = useParamNavigation();

  return (
    <Tabs defaultValue="employee">
      <TabsList>
        <TabsTrigger value="employee">{t("employee")}</TabsTrigger>
        <TabsTrigger value="attendance">{t("attendance")}</TabsTrigger>
        <TabsTrigger value="leave">{t("leave")}</TabsTrigger>
        <TabsTrigger value="payroll">{t("payroll")}</TabsTrigger>
        <TabsTrigger value="recruitment">{t("recruitment")}</TabsTrigger>
      </TabsList>

      <TabsContent value="employee" className="space-y-4">
        <WindowSelector windowDays={windowDays} onChange={(v) => setParam("days", v)} />
        <EmployeeReportsTab data={employeeReport} />
      </TabsContent>

      <TabsContent value="attendance" className="space-y-4">
        <WindowSelector windowDays={windowDays} onChange={(v) => setParam("days", v)} />
        <AttendanceReportsTab data={attendanceReport} />
      </TabsContent>

      <TabsContent value="leave" className="space-y-4">
        <div className="flex justify-end">
          <Select items={currentYearOptions(year)} value={String(year)} onValueChange={(v) => v && setParam("year", v)}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(currentYearOptions(year)).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <LeaveReportsTab data={leaveReport} />
      </TabsContent>

      <TabsContent value="payroll" className="space-y-4">
        <div className="flex justify-end">
          <Select
            items={Object.fromEntries(payrollReport.payRunOptions.map((r) => [r.id, r.label]))}
            value={payrollReport.selectedPayRun?.id}
            onValueChange={(v) => v && setParam("payRunId", v)}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder={tr("selectPayRun")} />
            </SelectTrigger>
            <SelectContent>
              {payrollReport.payRunOptions.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <PayrollReportsTab data={payrollReport} />
      </TabsContent>

      <TabsContent value="recruitment" className="space-y-4">
        <RecruitmentReportsTab data={recruitmentReport} />
      </TabsContent>
    </Tabs>
  );
}

function WindowSelector({ windowDays, onChange }: { windowDays: number; onChange: (v: string) => void }) {
  const t = useTranslations("modules.reports.windowOptions");
  const windowOptions = { "30": t("30"), "90": t("90"), "365": t("365") };
  return (
    <div className="flex justify-end">
      <Select items={windowOptions} value={String(windowDays)} onValueChange={(v) => v && onChange(v)}>
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(windowOptions).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ReportCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-medium text-foreground">{title}</h3>
      {children}
    </div>
  );
}

// ---------- Employee ----------

function EmployeeReportsTab({ data }: { data: EmployeeReportData }) {
  const t = useTranslations("modules.reports.employee");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("totalEmployees")} value={data.totalEmployees} />
        <StatCard label={t("newHires")} value={data.newHires} description={t("inSelectedPeriod")} />
        <StatCard label={t("terminations")} value={data.terminations} description={t("inSelectedPeriod")} />
        <StatCard label={t("resignations")} value={data.resignations} description={t("inSelectedPeriod")} />
      </div>
      <StatCard
        label={t("turnoverRate")}
        value={`${data.turnoverRate}%`}
        description={t("separationsInPeriod", { count: data.terminations + data.resignations })}
        className="max-w-xs"
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title={t("employeeStatus")}>
          <SimpleCountTable rows={data.statusBreakdown.map((r) => ({ label: r.label, count: r.count }))} />
        </ReportCard>
        <ReportCard title={t("employmentTypes")}>
          <SimpleCountTable rows={data.employmentTypeBreakdown} />
        </ReportCard>
        <ReportCard title={t("departmentHeadcount")}>
          <SimpleCountTable rows={data.departmentHeadcount.map((r) => ({ label: r.name, count: r.count }))} />
        </ReportCard>
        <ReportCard title={t("demographicsGender")}>
          <SimpleCountTable rows={data.genderBreakdown} />
        </ReportCard>
      </div>
    </div>
  );
}

// ---------- Attendance ----------

function AttendanceReportsTab({ data }: { data: AttendanceReportData }) {
  const t = useTranslations("modules.reports.attendance");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("attendanceRecords")} value={data.totalRecords} description={t("inSelectedPeriod")} />
        <StatCard label={t("presentRate")} value={`${data.presentRate}%`} />
        <StatCard label={t("totalWorkedHours")} value={data.totalWorkedHours} description={t("sumAcrossEmployees")} />
        <StatCard
          label={t("today")}
          value={data.todayBreakdown.find((r) => r.status === "present")?.count ?? 0}
          description={t("presentToday")}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title={t("statusBreakdown")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("status")}</TableHead>
                <TableHead className="text-right">{t("count")}</TableHead>
                <TableHead className="text-right">{t("percent")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.statusBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    {t("noAttendanceRecords")}
                  </TableCell>
                </TableRow>
              ) : (
                data.statusBreakdown.map((r) => (
                  <TableRow key={r.status}>
                    <TableCell>{r.label}</TableCell>
                    <TableCell className="text-right">{r.count}</TableCell>
                    <TableCell className="text-right">{r.percent}%</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ReportCard>
        <ReportCard title={t("todaysBreakdown")}>
          <SimpleCountTable rows={data.todayBreakdown.map((r) => ({ label: r.label, count: r.count }))} />
        </ReportCard>
        <ReportCard title={t("absenceLateTop10")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("employee")}</TableHead>
                <TableHead className="text-right">{t("absentDays")}</TableHead>
                <TableHead className="text-right">{t("lateDays")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.topAttendanceIssues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    {t("noAbsences")}
                  </TableCell>
                </TableRow>
              ) : (
                data.topAttendanceIssues.map((r) => (
                  <TableRow key={r.employeeId}>
                    <TableCell>{r.name}</TableCell>
                    <TableCell className="text-right">{r.absentDays}</TableCell>
                    <TableCell className="text-right">{r.lateDays}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ReportCard>
      </div>
    </div>
  );
}

// ---------- Leave ----------

function LeaveReportsTab({ data }: { data: LeaveReportData }) {
  const t = useTranslations("modules.reports.leave");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title={t("leaveUsageByType")}>
          <SimpleCountTable
            rows={data.usageByType.map((r) => ({ label: r.name, count: r.totalDaysUsed }))}
            countLabel={t("daysUsed")}
          />
        </ReportCard>
        <ReportCard title={t("departmentLeave")}>
          <SimpleCountTable
            rows={data.departmentLeave.map((r) => ({ label: r.name, count: r.totalDaysUsed }))}
            countLabel={t("daysUsed")}
          />
        </ReportCard>
      </div>
      <ReportCard title={t("absenceTrend")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("month")}</TableHead>
              <TableHead className="text-right">{t("totalLeaveDays")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.monthlyTrend.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-center text-muted-foreground">
                  {t("noApprovedLeave")}
                </TableCell>
              </TableRow>
            ) : (
              data.monthlyTrend.map((r) => (
                <TableRow key={r.month}>
                  <TableCell>{r.month}</TableCell>
                  <TableCell className="text-right">{r.totalDaysUsed}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </ReportCard>
      <ReportCard title={t("leaveBalancesYear", { year: data.year })}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employee")}</TableHead>
              <TableHead>{t("leaveType")}</TableHead>
              <TableHead className="text-right">{t("allocated")}</TableHead>
              <TableHead className="text-right">{t("used")}</TableHead>
              <TableHead className="text-right">{t("remaining")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.balances.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  {t("noBalances", { year: data.year })}
                </TableCell>
              </TableRow>
            ) : (
              data.balances.map((r, i) => (
                <TableRow key={`${r.employeeId}-${r.leaveType}-${i}`}>
                  <TableCell>{r.employeeName}</TableCell>
                  <TableCell>{r.leaveType}</TableCell>
                  <TableCell className="text-right">{r.allocated}</TableCell>
                  <TableCell className="text-right">{r.used}</TableCell>
                  <TableCell className="text-right">{r.remaining}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </ReportCard>
    </div>
  );
}

// ---------- Payroll ----------

function PayrollReportsTab({ data }: { data: PayrollReportData }) {
  const t = useTranslations("modules.reports.payroll");
  const tPayRunStatus = useTranslations("statusLabels.payRun");

  if (!data.selectedPayRun) {
    return (
      <EmptyState
        icon={Wallet}
        title={t("noPayRunsTitle")}
        description={t("noPayRunsDescription")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("grossEarnings")} value={money(data.grossEarningsTotal)} />
        <StatCard label={t("totalDeductions")} value={money(data.totalDeductionsTotal)} />
        <StatCard label={t("netPay")} value={money(data.netPayTotal)} />
        <StatCard label={t("payslips")} value={data.payslipCount} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title={t("earningsBreakdown")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("component")}</TableHead>
                <TableHead className="text-right">{t("total")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.earningsBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-muted-foreground">
                    {t("noEarnings")}
                  </TableCell>
                </TableRow>
              ) : (
                data.earningsBreakdown.map((r) => (
                  <TableRow key={r.componentName}>
                    <TableCell>{r.componentName}</TableCell>
                    <TableCell className="text-right">{money(r.total)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ReportCard>
        <ReportCard title={t("deductionsBreakdown")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("component")}</TableHead>
                <TableHead className="text-right">{t("total")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.deductionsBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-muted-foreground">
                    {t("noDeductions")}
                  </TableCell>
                </TableRow>
              ) : (
                data.deductionsBreakdown.map((r) => (
                  <TableRow key={r.componentName}>
                    <TableCell>{r.componentName}</TableCell>
                    <TableCell className="text-right">{money(r.total)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ReportCard>
        <ReportCard title={t("departmentPayroll")}>
          <SimpleCountTable
            rows={data.departmentPayroll.map((r) => ({ label: r.name, count: r.totalNetPay }))}
            countLabel={t("netPay")}
            formatCount={money}
          />
        </ReportCard>
        <ReportCard title={t("salaryExpenseTrend")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("period")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead className="text-right">{t("netPay")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.runsTrend.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.periodLabel}</TableCell>
                  <TableCell className="text-muted-foreground">{tPayRunStatus(r.status)}</TableCell>
                  <TableCell className="text-right">{money(r.totalNetPay)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ReportCard>
      </div>
    </div>
  );
}

// ---------- Recruitment ----------

function RecruitmentReportsTab({ data }: { data: RecruitmentReportData }) {
  const t = useTranslations("modules.reports.recruitment");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("openPositions")} value={data.openPositionsCount} />
        <StatCard label={t("totalCandidates")} value={data.totalCandidates} />
        <StatCard label={t("hired")} value={data.hiredCount} />
        <StatCard label={t("hiringRate")} value={`${data.hiringRate}%`} />
      </div>
      {data.avgTimeToHireDays !== null && (
        <StatCard
          label={t("avgTimeToHire")}
          value={t("avgTimeToHireValue", { days: data.avgTimeToHireDays })}
          description={t("approxBasedOnLastUpdate")}
          className="max-w-xs"
        />
      )}
      <ReportCard title={t("openPositionsCard")}>
        {data.openPositions.length === 0 ? (
          <EmptyState icon={Briefcase} title={t("noOpenPositionsTitle")} description={t("noOpenPositionsDescription")} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("title")}</TableHead>
                <TableHead>{t("department")}</TableHead>
                <TableHead>{t("location")}</TableHead>
                <TableHead>{t("type")}</TableHead>
                <TableHead>{t("hiringManager")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.openPositions.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.title}</TableCell>
                  <TableCell>{p.departmentName}</TableCell>
                  <TableCell>{p.location ?? "—"}</TableCell>
                  <TableCell>{p.employmentTypeLabel ?? "—"}</TableCell>
                  <TableCell>{p.hiringManagerName ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </ReportCard>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title={t("candidatePipeline")}>
          <SimpleCountTable rows={data.funnel.map((r) => ({ label: r.label, count: r.count }))} />
        </ReportCard>
        <ReportCard title={t("recruitmentSource")}>
          <SimpleCountTable rows={data.sourceBreakdown.map((r) => ({ label: r.source, count: r.count }))} />
        </ReportCard>
      </div>
    </div>
  );
}

// ---------- Shared ----------

function SimpleCountTable({
  rows,
  countLabel,
  formatCount,
}: {
  rows: { label: string; count: number }[];
  countLabel?: string;
  formatCount?: (n: number) => string;
}) {
  const t = useTranslations("modules.reports.shared");
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noDataYet")}</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("name")}</TableHead>
          <TableHead className="text-right">{countLabel ?? t("count")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.label}>
            <TableCell>{r.label}</TableCell>
            <TableCell className="text-right">{formatCount ? formatCount(r.count) : r.count}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
