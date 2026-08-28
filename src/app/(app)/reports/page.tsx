import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import {
  getAttendanceReportData,
  getEmployeeReportData,
  getLeaveReportData,
  getPayrollReportData,
  getRecruitmentReportData,
} from "@/lib/reports/queries";

import { ReportsManager } from "./reports-manager";

const DEFAULT_WINDOW_DAYS = 30;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; year?: string; payRunId?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { days: daysParam, year: yearParam, payRunId } = await searchParams;
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const windowDays = Math.max(1, Number(daysParam) || DEFAULT_WINDOW_DAYS);
  const year = Math.max(2000, Number(yearParam) || new Date().getFullYear());

  const [employeeReport, attendanceReport, leaveReport, payrollReport, recruitmentReport] = await Promise.all([
    getEmployeeReportData(check.companyId, windowDays),
    getAttendanceReportData(check.companyId, windowDays),
    getLeaveReportData(check.companyId, year),
    getPayrollReportData(check.companyId, payRunId),
    getRecruitmentReportData(check.companyId),
  ]);

  return (
    <>
      <SiteHeader title={t("/reports")} />
      <div className="flex-1 p-6">
        <ReportsManager
          windowDays={windowDays}
          year={year}
          employeeReport={employeeReport}
          attendanceReport={attendanceReport}
          leaveReport={leaveReport}
          payrollReport={payrollReport}
          recruitmentReport={recruitmentReport}
        />
      </div>
    </>
  );
}
