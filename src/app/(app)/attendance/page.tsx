import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import {
  ATTENDANCE_STATUS_LABELS,
  computeWorkedMinutes,
  formatMinutes,
  type AttendanceRecord,
} from "@/lib/types/attendance";

import { AttendanceTracker } from "./attendance-tracker";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default async function AttendancePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: todayRecord }, { data: history }] = await Promise.all([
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
  ]);

  return (
    <>
      <SiteHeader title="My Attendance" />
      <div className="flex-1 space-y-6 p-6">
        <AttendanceTracker today={todayRecord} />

        <div>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            Recent history
          </h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead>Check-out</TableHead>
                  <TableHead>Worked</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(history ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No attendance history yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  (history ?? []).map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">
                        {new Date(record.date).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.check_in
                          ? new Date(record.check_in).toLocaleTimeString(
                              undefined,
                              { hour: "numeric", minute: "2-digit" },
                            )
                          : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.check_out
                          ? new Date(record.check_out).toLocaleTimeString(
                              undefined,
                              { hour: "numeric", minute: "2-digit" },
                            )
                          : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatMinutes(computeWorkedMinutes(record))}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {ATTENDANCE_STATUS_LABELS[record.status]}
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
