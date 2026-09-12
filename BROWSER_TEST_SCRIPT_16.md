# HR Management System — Browser QA Test Script 16 (Platform Users, Reports, Company Property, Document Library)

Hand this whole file to a Claude agent that has browser/computer-use access.
This script covers four areas that have gotten little to no dedicated
testing so far: the super-admin platform-wide user directory (never
tested as its own page before), four of the five Reports & Analytics tabs
(only Recruitment has been checked, in a previous script), Company
Property, and the Company Document Library's HR-only vs. employee-visible
split (a real access-control boundary that's never been exercised).
Follow each case's "Steps" exactly and compare against "Expect". Note
PASS/FAIL for each, with a one-line note on any FAIL. Don't stop after one
failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from prior scripts, plus the
  platform `super_admin` account:

| Role | Email | Password |
|---|---|---|
| `super_admin` | `superadmin@test.com` | `TestPass1234` |
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- A recent fix capped several money fields (including Company Property's
  purchase cost) to match their database column's real range. Suite 3
  re-verifies that specific fix live.

---

## Suite 1 — Super-Admin: Platform Users Directory

**1.1 — All users across all companies are visible**
Steps: As the `super_admin` account, go to `/super-admin/users`.
Expect: Users from more than one company appear in the same table (not
just Company A) — this is a platform-wide view, not scoped to one tenant.
Each row shows name, email, role, company, active/inactive status, and a
joined date.

**1.2 — Search filters correctly**
Steps: Type "compa" (or another distinctive fragment from Company A's test
account emails) into the search box.
Expect: The table narrows to just matching users (by name, email, or
company name) without a page reload.

**1.3 — Clicking a user's company navigates correctly**
Steps: Click the company name on any row.
Expect: Navigates to that company's `/super-admin/companies/[id]` detail
page, showing the right company.

**1.4 — Non-super-admins can't reach this page**
Steps: Log in as `admin.compa@test.com` (company_admin — the highest
non-platform role) and try navigating directly to `/super-admin/users`.
Expect: Redirected away — not shown the platform-wide user list. Company
admins should only ever see their own company's people via `/employees`,
never a cross-tenant view.

---

## Suite 2 — Reports & Analytics (Employee, Attendance, Leave, Payroll tabs)

*(Recruitment tab was already checked in a previous script — skip it here.)*

**2.1 — Employee tab numbers are internally consistent**
Steps: As `hr`/`company_admin`, go to `/reports`, Employee tab.
Expect: Whatever breakdown is shown (by role, by department, active vs.
inactive, etc.) sums back up to the total headcount shown elsewhere on
the same tab — no numbers that visibly don't add up.

**2.2 — Attendance tab reflects real check-in data**
Steps: Same page, Attendance tab. Cross-reference against what you know
from `/employees` or the dashboard (e.g. who's checked in today).
Expect: The figures shown are plausible given that data — not all zeros
if people have actually checked in, not obviously wrong.

**2.3 — Leave tab reflects real leave data**
Steps: Same page, Leave tab.
Expect: Pending/approved leave counts look consistent with what exists in
`/leave/team` for this company right now.

**2.4 — Payroll tab reflects a real pay run**
Steps: Same page, Payroll tab. Cross-reference against a finalized pay
run under `/payroll/runs`.
Expect: Earnings/deductions breakdown figures are non-zero and plausibly
match that pay run's data (exact-to-the-cent isn't required — just
"clearly derived from real data," not placeholder/broken numbers).

**2.5 — Reports page is admin/hr only**
Steps: Log in as `manager.compa@test.com`, then `employee.compa@test.com`.
Try navigating directly to `/reports` as each.
Expect: Both are redirected away — this page should never be reachable
by a manager or employee.

---

## Suite 3 — Company Property

**3.1 — Create an item**
Steps: As `hr`/`company_admin`, go to `/company/property`. Click the
"new item" button. Fill in Name (e.g. "QA Test Laptop"), Category
"Computer", Quantity `2`, a Purchase cost of `1200.50`, and Status
"Active". Submit.
Expect: New row appears in the table with the right category badge, qty,
cost formatted as currency, and status badge — no reload needed.

**3.2 — Oversized purchase cost is rejected cleanly (verifies a just-shipped fix)**
Steps: Create another item, same as above but set Purchase cost to
`99999999999999` (way too large).
Expect: A clear validation error about the amount being too large —
NOT a raw database error message (something mentioning "numeric field
overflow" or a stack-trace-looking string would mean the fix didn't
actually take effect).

**3.3 — Edit and change status**
Steps: Edit the item from 3.1, change its Status to "Under maintenance",
save.
Expect: Status badge updates in the table.

**3.4 — Delete**
Steps: Delete both test items created above (with the confirmation
dialog).
Expect: Both are removed from the list.

**3.5 — Employees can't see or reach this page**
Steps: Log in as `employee.compa@test.com`, try navigating directly to
`/company/property`.
Expect: Redirected away. This module has no employee-facing view at all
(unlike, say, Skills Management) — confirm there's no sidebar link to it
for this role either.

---

## Suite 4 — Company Document Library (HR-Only vs. Employee-Visible)

**4.1 — Upload one HR-only and one employee-visible document**
Steps: As `hr`/`company_admin`, go to `/company/document-library`. Create
a document named "QA Confidential Doc" with Category "HR" and Visibility
set to HR-only (attach any small file if a file upload is required).
Create a second document named "QA Public Policy Doc" with Category
"Policies" and Visibility set to employee-visible.
Expect: Both appear in the HR-side list, each showing its visibility
setting clearly.

**4.2 — Employees only see the employee-visible one**
Steps: Log in as `employee.compa@test.com`, go to `/document-library`.
Expect: "QA Public Policy Doc" appears. "QA Confidential Doc" does
**NOT** appear anywhere on this page — not in a locked/grayed-out state,
just genuinely absent from the list. This is a real access-control
boundary (confidential company documents), not just a cosmetic filter —
treat any sign of the HR-only document leaking through as high severity.

**4.3 — Employee can open/download the visible one**
Steps: Still as the employee, try to open or download "QA Public Policy
Doc" from the list.
Expect: Opens or downloads successfully.

**4.4 — HR can edit and delete both**
Steps: Back as `hr`/`company_admin`, edit "QA Public Policy Doc" (e.g.
change its category), then delete both test documents created in 4.1.
Expect: Edit saves correctly; both deletions succeed and the documents
disappear from both the HR-side list and (if checked again) the employee
list.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected.

Flag as **high severity**:
- Suite 4.2 failing in the direction of the HR-only document being
  visible to the employee — that's a real confidential-data leak, not a
  cosmetic bug.
- Suite 1.4 or 2.5 failing (a company_admin/manager/employee reaching a
  platform-wide or admin-only page they shouldn't) — a real privilege
  boundary, not a UX nicety.
- Suite 3.2 failing in the direction of a raw database error reaching the
  screen — means the recent validation fix didn't actually take effect.

Everything else (exact report numbers, exact copy wording, whether a
deleted item's row disappears instantly vs. needing a moment) is normal
severity — note it, don't block on it.
