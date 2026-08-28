import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { summarizeAuditLog } from "@/lib/audit/summarize";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { AuditLog } from "@/lib/types/audit-log";

import { AuditLogsManager, type AuditLogRow } from "./audit-logs-manager";

const DEFAULT_WINDOW_DAYS = 30;

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { days: daysParam } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const windowDays = Math.max(1, Number(daysParam) || DEFAULT_WINDOW_DAYS);
  const since = new Date();
  since.setDate(since.getDate() - windowDays);

  const supabase = await createClient();
  const { data: logs } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("company_id", profile.company_id)
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<AuditLog[]>();

  const profileLogs = (logs ?? []).filter((log) => log.table_name === "profiles");
  const employeeIds = [...new Set(profileLogs.map((log) => log.record_id))];

  const employeeNames = new Map<string, string>();
  if (employeeIds.length) {
    const { data: employees } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", employeeIds)
      .returns<{ id: string; full_name: string | null; email: string }[]>();
    for (const e of employees ?? []) {
      employeeNames.set(e.id, e.full_name ?? e.email);
    }
  }

  const rows: AuditLogRow[] = (logs ?? []).map((log) => ({
    log,
    summary: summarizeAuditLog(log, employeeNames.get(log.record_id)),
  }));

  return (
    <>
      <SiteHeader title={t("/company/audit-logs")} />
      <div className="flex-1 p-6">
        <AuditLogsManager key={windowDays} rows={rows} windowDays={windowDays} />
      </div>
    </>
  );
}
