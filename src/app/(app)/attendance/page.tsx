import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { CalendarOff, Clock } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { getCompanyTimezone } from "@/lib/company/timezone";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { findHolidayOn } from "@/lib/holidays/resolve-holidays";
import { getEffectiveShift } from "@/lib/shifts/effective-shift";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import {
  computeWorkedMinutes,
  formatMinutes,
  type AttendanceRecord,
  type AttendanceStatus,
} from "@/lib/types/attendance";
import { formatTimeOfDay, formatWorkingDays, getWeekdayShortLabels } from "@/lib/types/shift";
import type { VariantProps } from "class-variance-authority";

import { AttendanceTracker } from "./attendance-tracker";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<AttendanceStatus, BadgeVariant> = {
  present: "success",
  work_from_home: "success",
  late: "warning",
  half_day: "warning",
  business_trip: "secondary",
  leave: "secondary",
  holiday: "outline",
  weekend: "outline",
  absent: "destructive",
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default async function AttendancePage() {
  const t = await getTranslations("pageTitles");
  const tm = await getTranslations("modules.attendance");
  const ts = await getTranslations("statusLabels.attendance");
  const locale = await getLocale();
  const weekdayLabels = getWeekdayShortLabels(locale);
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: todayRecord }, { data: history }, shift, { data: holidays }, companyTimezone] =
    await Promise.all([
      supabase
        .from("attendance")
        .select("*")
        .eq("employee_id", profile.id)
        .eq("date", todayStr())
        .maybeSingle<AttendanceRecord>(),
      supabase
        .from("attendance")
        .select("*")
        .eq("employee_id", profile.id)
        .order("date", { ascending: false })
        .limit(14)
        .returns<AttendanceRecord[]>(),
      getEffectiveShift(supabase, profile),
      supabase
        .from("holidays")
        .select("id, name, date, is_recurring, branch_id, department_id")
        .eq("company_id", profile.company_id),
      getCompanyTimezone(supabase, profile.company_id),
    ]);

  const todaysHoliday = findHolidayOn(holidays ?? [], todayStr(), profile);

  return (
    <>
      <SiteHeader title={t("/attendance")} />
      <div className="flex-1 space-y-6 p-6">
        {todaysHoliday && (
          <div className="flex items-center gap-2 rounded-xl border bg-card p-4 text-sm">
            <CalendarOff className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              {tm("todayIsHoliday")} <span className="font-medium">{todaysHoliday.name}</span>
            </span>
          </div>
        )}

        {shift && (
          <div className="flex items-center gap-2 rounded-xl border bg-card p-4 text-sm">
            <Clock className="size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-medium">{shift.name}</span>
              <span className="text-muted-foreground">
                {" "}
                · {formatTimeOfDay(shift.start_time)}–
                {formatTimeOfDay(shift.end_time)} ·{" "}
                {formatWorkingDays(shift.working_days, weekdayLabels, tm("everyDay"))}
              </span>
            </span>
          </div>
        )}

        <AttendanceTracker today={todayRecord} companyTimezone={companyTimezone} />

        <div>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            {tm("recentHistory")}
          </h2>
          <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tm("date")}</TableHead>
                  <TableHead>{tm("checkIn")}</TableHead>
                  <TableHead>{tm("checkOut")}</TableHead>
                  <TableHead>{tm("worked")}</TableHead>
                  <TableHead>{tm("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(history ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {tm("noHistory")}
                    </TableCell>
                  </TableRow>
                ) : (
                  (history ?? []).map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">
                        {new Date(`${record.date}T00:00:00`).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.check_in
                          ? new Date(record.check_in).toLocaleTimeString(undefined, {
                              hour: "numeric",
                              minute: "2-digit",
                              timeZone: companyTimezone,
                            })
                          : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.check_out
                          ? new Date(record.check_out).toLocaleTimeString(undefined, {
                              hour: "numeric",
                              minute: "2-digit",
                              timeZone: companyTimezone,
                            })
                          : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatMinutes(computeWorkedMinutes(record))}
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_BADGE_VARIANT[record.status]}>
                          {ts(record.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </>
  );
}
