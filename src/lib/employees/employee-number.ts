import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

// "New York" -> "NY" (first letter of every word).
function allInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

// "Online" -> "O" (first letter of the first word only).
function firstInitial(name: string): string {
  return name.trim().split(/\s+/)[0]?.[0]?.toUpperCase() ?? "";
}

const FALLBACK_PREFIX = "EMP";

// Auto-assigns a readable employee ID on invite, e.g. a "New York" branch +
// "Online" department -> "NYO0001", "NYO0002", ... The sequence is scoped to
// this exact prefix (branch+department combo) within the company, so a
// different branch/department pair starts its own count at 0001. Falls back
// to a generic "EMP" prefix (its own sequence) when either branch or
// department isn't set yet -- still auto-assigned, still editable later by
// HR/company admin once the real branch/department is known.
//
// This is a best-effort convenience, not a strict allocator: two invites
// landing in the same instant for the same branch+department could compute
// the same next number. The unique (company_id, employee_number) constraint
// (0004_module4_5_employee_management.sql) is the real backstop -- callers
// should retry with a fresh number on a unique-violation insert/update.
export async function generateEmployeeNumber(
  adminClient: AdminClient,
  companyId: string,
  branchId: string | null,
  departmentId: string | null,
  attempt = 0,
): Promise<string> {
  let prefix = FALLBACK_PREFIX;

  if (branchId && departmentId) {
    const [{ data: branch }, { data: department }] = await Promise.all([
      adminClient.from("branches").select("name").eq("id", branchId).maybeSingle(),
      adminClient.from("departments").select("name").eq("id", departmentId).maybeSingle(),
    ]);
    if (branch?.name && department?.name) {
      prefix = `${allInitials(branch.name)}${firstInitial(department.name)}` || FALLBACK_PREFIX;
    }
  }

  const { data: existing } = await adminClient
    .from("profiles")
    .select("employee_number")
    .eq("company_id", companyId)
    .like("employee_number", `${prefix}____`);

  const pattern = new RegExp(`^${prefix}(\\d{4})$`);
  let maxSeq = 0;
  for (const row of existing ?? []) {
    const match = row.employee_number ? pattern.exec(row.employee_number) : null;
    if (match) maxSeq = Math.max(maxSeq, parseInt(match[1]!, 10));
  }

  const nextSeq = maxSeq + 1 + attempt;
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}
