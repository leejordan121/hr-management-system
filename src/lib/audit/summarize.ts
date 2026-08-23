import { EMPLOYEE_STATUS_LABELS, EMPLOYMENT_TYPE_LABELS } from "@/lib/types/employee";
import { AUDIT_LOG_TABLE_LABELS, type AuditLog } from "@/lib/types/audit-log";

const PROFILE_FIELD_LABELS: Record<string, string> = {
  role: "role",
  company_id: "company",
  branch_id: "branch",
  department_id: "department",
  manager_id: "manager",
  shift_id: "shift",
  employment_type: "employment type",
  employee_status: "employment status",
  employee_number: "employee number",
  job_title: "job title",
  joining_date: "joining date",
  confirmation_date: "confirmation date",
  probation_end_date: "probation end date",
  contract_start_date: "contract start date",
  contract_end_date: "contract end date",
  work_location: "work location",
  is_active: "active status",
};

type FieldChange = { old: unknown; new: unknown };

function formatValue(field: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (field === "employment_type" && typeof value === "string") {
    return EMPLOYMENT_TYPE_LABELS[value as keyof typeof EMPLOYMENT_TYPE_LABELS] ?? value;
  }
  if (field === "employee_status" && typeof value === "string") {
    return EMPLOYEE_STATUS_LABELS[value as keyof typeof EMPLOYEE_STATUS_LABELS] ?? value;
  }
  if (field === "is_active") return value ? "Active" : "Inactive";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

/** `employeeName` is only needed/used for `table_name === "profiles"` rows. */
export function summarizeAuditLog(log: AuditLog, employeeName?: string): string {
  const tableLabel = (AUDIT_LOG_TABLE_LABELS[log.table_name] ?? log.table_name).toLowerCase();

  if (log.table_name === "profiles") {
    const diff = log.diff as Record<string, FieldChange>;
    const parts = Object.entries(diff).map(([field, change]) => {
      const label = PROFILE_FIELD_LABELS[field] ?? field;
      return `${label}: ${formatValue(field, change.old)} → ${formatValue(field, change.new)}`;
    });
    return `${log.actor_name} changed ${employeeName ?? "an employee"}'s ${parts.join("; ")}`;
  }

  if (log.table_name === "offboardings") {
    if (log.action === "insert") return `${log.actor_name} opened an offboarding case`;
    const diff = log.diff as Record<string, FieldChange>;
    const status = diff.status?.new;
    return `${log.actor_name} marked an offboarding case as ${typeof status === "string" ? status : "updated"}`;
  }

  if (log.table_name === "pay_runs") {
    const diff = log.diff as Record<string, FieldChange>;
    const status = diff.status?.new;
    return status === "paid"
      ? `${log.actor_name} marked a pay run as paid`
      : `${log.actor_name} finalized a pay run`;
  }

  if (log.action === "insert" || log.action === "delete") {
    const row = log.diff as { name?: string; title?: string };
    const name = row.name ?? row.title;
    const verb = log.action === "insert" ? "created" : "deleted";
    return `${log.actor_name} ${verb} ${tableLabel}${name ? ` "${name}"` : ""}`;
  }

  const diff = log.diff as Record<string, FieldChange>;
  const changedKeys = Object.keys(diff);
  return `${log.actor_name} updated ${tableLabel}${changedKeys.length ? ` (${changedKeys.join(", ")})` : ""}`;
}
