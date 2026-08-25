"use client";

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

const WINDOW_OPTIONS: Record<string, string> = {
  "30": "Last 30 days",
  "90": "Last 90 days",
  "365": "Last 12 months",
};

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
  const setParam = useParamNavigation();

  return (
    <Tabs defaultValue="employee">
      <TabsList>
        <TabsTrigger value="employee">Employee</TabsTrigger>
        <TabsTrigger value="attendance">Attendance</TabsTrigger>
        <TabsTrigger value="leave">Leave</TabsTrigger>
        <TabsTrigger value="payroll">Payroll</TabsTrigger>
        <TabsTrigger value="recruitment">Recruitment</TabsTrigger>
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
              <SelectValue placeholder="Select a pay run" />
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
  return (
    <div className="flex justify-end">
      <Select items={WINDOW_OPTIONS} value={String(windowDays)} onValueChange={(v) => v && onChange(v)}>
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(WINDOW_OPTIONS).map(([value, label]) => (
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
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total employees" value={data.totalEmployees} />
        <StatCard label="New hires" value={data.newHires} description="In selected period" />
        <StatCard label="Terminations" value={data.terminations} description="In selected period" />
        <StatCard label="Resignations" value={data.resignations} description="In selected period" />
      </div>
      <StatCard
        label="Turnover rate"
        value={`${data.turnoverRate}%`}
        description={`${data.terminations + data.resignations} separation(s) in selected period`}
        className="max-w-xs"
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title="Employee status">
          <SimpleCountTable rows={data.statusBreakdown.map((r) => ({ label: r.label, count: r.count }))} />
        </ReportCard>
        <ReportCard title="Employment types">
          <SimpleCountTable rows={data.employmentTypeBreakdown} />
        </ReportCard>
        <ReportCard title="Department headcount">
          <SimpleCountTable rows={data.departmentHeadcount.map((r) => ({ label: r.name, count: r.count }))} />
        </ReportCard>
        <ReportCard title="Demographics (gender)">
          <SimpleCountTable rows={data.genderBreakdown} />
        </ReportCard>
      </div>
    </div>
  );
}

// ---------- Attendance ----------

function AttendanceReportsTab({ data }: { data: AttendanceReportData }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Attendance records" value={data.totalRecords} description="In selected period" />
        <StatCard label="Present rate" value={`${data.presentRate}%`} />
        <StatCard label="Total worked hours" value={data.totalWorkedHours} description="Sum across all employees" />
        <StatCard
          label="Today"
          value={data.todayBreakdown.find((r) => r.status === "present")?.count ?? 0}
          description="Present today"
        />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title="Status breakdown">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Count</TableHead>
                <TableHead className="text-right">%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.statusBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    No attendance records in this period.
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
        <ReportCard title="Today's breakdown">
          <SimpleCountTable rows={data.todayBreakdown.map((r) => ({ label: r.label, count: r.count }))} />
        </ReportCard>
        <ReportCard title="Absence & late — top 10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead className="text-right">Absent days</TableHead>
                <TableHead className="text-right">Late days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.topAttendanceIssues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    No absences or late check-ins in this period.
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
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title="Leave usage by type">
          <SimpleCountTable
            rows={data.usageByType.map((r) => ({ label: r.name, count: r.totalDaysUsed }))}
            countLabel="Days used"
          />
        </ReportCard>
        <ReportCard title="Department leave">
          <SimpleCountTable
            rows={data.departmentLeave.map((r) => ({ label: r.name, count: r.totalDaysUsed }))}
            countLabel="Days used"
          />
        </ReportCard>
      </div>
      <ReportCard title="Absence trend — last 6 months">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Total leave days</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.monthlyTrend.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-center text-muted-foreground">
                  No approved leave in the last 6 months.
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
      <ReportCard title={`Leave balances — ${data.year}`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Leave type</TableHead>
              <TableHead className="text-right">Allocated</TableHead>
              <TableHead className="text-right">Used</TableHead>
              <TableHead className="text-right">Remaining</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.balances.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No leave balances set up for {data.year}.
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
  if (!data.selectedPayRun) {
    return (
      <EmptyState
        icon={Wallet}
        title="No pay runs yet"
        description="Payroll reports will appear once at least one pay run has been created."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Gross earnings" value={money(data.grossEarningsTotal)} />
        <StatCard label="Total deductions" value={money(data.totalDeductionsTotal)} />
        <StatCard label="Net pay" value={money(data.netPayTotal)} />
        <StatCard label="Payslips" value={data.payslipCount} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ReportCard title="Earnings breakdown (incl. allowances & bonuses)">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.earningsBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-muted-foreground">
                    No earning line items for this pay run.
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
        <ReportCard title="Deductions breakdown (incl. tax)">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.deductionsBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-muted-foreground">
                    No deduction line items for this pay run.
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
        <ReportCard title="Department payroll">
          <SimpleCountTable
            rows={data.departmentPayroll.map((r) => ({ label: r.name, count: r.totalNetPay }))}
            countLabel="Net pay"
            formatCount={money}
          />
        </ReportCard>
        <ReportCard title="Salary expense trend">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Net pay</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.runsTrend.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.periodLabel}</TableCell>
                  <TableCell className="capitalize text-muted-foreground">{r.status}</TableCell>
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
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open positions" value={data.openPositionsCount} />
        <StatCard label="Total candidates" value={data.totalCandidates} />
        <StatCard label="Hired" value={data.hiredCount} />
        <StatCard label="Hiring rate" value={`${data.hiringRate}%`} />
      </div>
      {data.avgTimeToHireDays !== null && (
        <StatCard
          label="Avg. time to hire"
          value={`${data.avgTimeToHireDays} days`}
          description="Approximate — based on last status update, not a full history"
          className="max-w-xs"
        />
      )}
      <ReportCard title="Open positions">
        {data.openPositions.length === 0 ? (
          <EmptyState icon={Briefcase} title="No open positions" description="All positions are currently closed." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Hiring manager</TableHead>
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
        <ReportCard title="Candidate pipeline">
          <SimpleCountTable rows={data.funnel.map((r) => ({ label: r.label, count: r.count }))} />
        </ReportCard>
        <ReportCard title="Recruitment source">
          <SimpleCountTable rows={data.sourceBreakdown.map((r) => ({ label: r.source, count: r.count }))} />
        </ReportCard>
      </div>
    </div>
  );
}

// ---------- Shared ----------

function SimpleCountTable({
  rows,
  countLabel = "Count",
  formatCount,
}: {
  rows: { label: string; count: number }[];
  countLabel?: string;
  formatCount?: (n: number) => string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No data yet.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead className="text-right">{countLabel}</TableHead>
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
