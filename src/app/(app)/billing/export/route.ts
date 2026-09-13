import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

// A plain Server Action's response is a fully-buffered RSC payload -- it
// would hit the 12MB serverActions.bodySizeLimit (next.config.ts) on any
// real company's data. A Route Handler can stream instead, and (unlike
// the DB write guard) doesn't need a service-role client: SELECT is never
// blocked by a paused subscription, so this reads through the calling
// user's own session and RLS scopes it exactly like every other page.
//
// Scope for this pass: core relational data only. Uploaded files (avatars,
// employee documents, certifications, company documents) are NOT
// included -- stated plainly in the billing page's copy rather than half
// -building signed-URL bundling here.
const EXPORT_TABLES = [
  "profiles",
  "attendance",
  "leave_requests",
  "leave_balances",
  "expenses",
  "time_entries",
  "pay_runs",
  "payslips",
] as const;

const PAGE_SIZE = 1000;

// profiles carries auth-adjacent fields that have no business in a data
// export -- select an explicit column list instead of "*".
const PROFILE_COLUMNS =
  "id, full_name, email, role, employee_number, job_title, department_id, branch_id, " +
  "employment_type, employee_status, joining_date, phone, gender, date_of_birth";

function columnsFor(table: (typeof EXPORT_TABLES)[number]): string {
  return table === "profiles" ? PROFILE_COLUMNS : "*";
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Not signed in.", { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, company_id")
    .eq("id", user.id)
    .single();

  // Role-gate only, deliberately not requireCompanyAdminOrHr() -- exports
  // must keep working even when the subscription is blocked, since "export
  // your data" is the one thing a paused company_admin/hr can still do.
  if (!profile || (profile.role !== "company_admin" && profile.role !== "hr")) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for (const table of EXPORT_TABLES) {
        controller.enqueue(encoder.encode(JSON.stringify({ table }) + "\n"));

        let from = 0;
        for (;;) {
          const { data: rows, error } = await supabase
            .from(table)
            .select(columnsFor(table))
            .range(from, from + PAGE_SIZE - 1);

          if (error || !rows || rows.length === 0) break;

          for (const row of rows) {
            controller.enqueue(encoder.encode(JSON.stringify(row) + "\n"));
          }
          if (rows.length < PAGE_SIZE) break;
          from += PAGE_SIZE;
        }
      }
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Content-Disposition": "attachment; filename=company-data-export.ndjson",
    },
  });
}
