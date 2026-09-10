# HR Management System — Browser QA Test Script 2 (Permissions, Isolation, Payroll & Report Accuracy)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is a follow-up to `BROWSER_TEST_SCRIPT.md`, covering things that script
doesn't: whether role restrictions are actually *enforced* server-side (not
just hidden buttons), whether one company can ever see another company's
data, whether payroll/report numbers are arithmetically correct, and
whether specific actions produce the notifications they should. Follow each
test case's "Steps" exactly and compare against "Expect". Note PASS/FAIL for
each, with a one-line note on any FAIL. Don't stop after one failure — note
it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page — a different project on this
  machine sometimes claims port 3000).
- Everything below is already provisioned — just log in with these, no
  signup/invite flow needed for this script:

**Company A — "Acme Corp A"** (use these for Suites 1, 2, 3, 4, 5):

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

**Company B — "Beta Corp B"** (only needed as a cross-company isolation
*target* in Suite 2 — you never need to log into Company B itself, just
paste these URLs while logged into Company A above):

- Employee profile: `/employees/ff268d4f-ff9d-4d4b-af6d-bd8302206554`
  (Betty Beta, `betty.compb@test.com`)
- Payroll run: `/payroll/runs/e667e112-1016-4a56-8375-7c70da14bb5f`

If any of these logins fail (e.g. the database was reset since this script
was generated), you'll need to set this up fresh yourself: sign up two
companies (one admin account each), invite `hr`/`manager`/`employee`
accounts into the first one via Employees → Add employee, and note down a
second company's employee profile URL and one payroll run URL to use as
the Suite 2 isolation targets. Password rule everywhere: at least 10
characters, one letter, one number.

---

## Suite 1 — Role Enforcement (not just hidden buttons)

For each case: log in as the stated role, then take the stated action —
**directly navigating to the URL or submitting the form**, not just
checking whether a nav link/button is visible (a hidden button that the
server would still accept is the real bug to catch here).

**1.1 — Non-super-admin blocked from the super-admin company list**
Steps: Log in as Company A's `company_admin` (or any non-`super_admin`
role). Navigate directly to `/super-admin/companies`.
Expect: Redirected away (to `/`), not shown the company list.

**1.2 — Manager/employee blocked from inviting employees**
Steps: Log in as Company A's `manager`. Navigate to `/employees`. If an
"Add employee" button is visible, click it and try submitting a new invite.
If it's hidden, that alone isn't a pass — also try navigating directly to
whatever URL the button would normally post to, if you can find it via the
page's form action, to confirm the server itself rejects it.
Expect: Either the button is absent AND a direct submit attempt is
rejected with a permissions error, or (minimum bar) the submit is rejected
with a clear "you don't have permission" error — not a silent success and
not a raw 500.

**1.3 — Manager/employee blocked from viewing audit logs**
Steps: Log in as Company A's `manager` or `employee`. Navigate directly to
`/company/audit-logs`.
Expect: Redirected away (to `/`), not shown the audit log.

**1.4 — Manager blocked from finalizing a payroll run**
Steps: Log in as Company A's `company_admin` or `hr`, create a payroll run
for the current month (Payroll → Runs → Create). Log out, log in as Company
A's `manager`. Navigate to that same payroll run's URL (`/payroll/runs/[id]`
— get the exact URL from the admin's browser address bar in the previous
step). Try to Finalize or Mark Paid it.
Expect: Action is rejected with a permissions error — a `manager` account
must not be able to finalize or mark a payroll run paid.

**1.5 — Employee blocked from another employee's request review**
Steps: Log in as Company A's `employee`. Navigate directly to
`/requests/review` and `/leave/team`.
Expect: Either redirected away, or the page loads but shows no pending
requests to approve/reject (no action buttons that would let a plain
employee approve someone else's request).

---

## Suite 2 — Cross-Company Data Isolation

*(Uses Company B's data created in Setup.)*

**2.1 — Can't view another company's employee by URL**
Steps: Log in as Company A's `company_admin`. Take Company B's employee
profile URL (`/employees/{company-b-employee-id}`) and paste it directly
into the address bar while still logged into Company A.
Expect: A 404 / "not found" page — not Company B's employee data.

**2.2 — Can't view another company's payroll run by URL**
Steps: Still logged in as Company A. Paste Company B's payroll run URL
(`/payroll/runs/{company-b-run-id}`) into the address bar.
Expect: 404 / "not found" — not Company B's payroll numbers.

**2.3 — Audit log never shows another company's rows**
Steps: Log in as Company A's `company_admin` or `hr`. Go to
`/company/audit-logs`. Scan the list.
Expect: Every row is clearly Company A activity — no Company B employee
names, emails, or actions appear anywhere in the list.

**2.4 — Employee directory never shows another company's people**
Steps: Still as Company A. Go to `/employees` and `/directory`. Search for
Company B's employee by name.
Expect: Zero results — Company B's employee never appears, even by exact
name search.

---

## Suite 3 — Payroll Math Correctness

**3.1 — Set up a known salary structure**
Steps: As Company A `company_admin`/`hr`, go to Payroll → Salary
Structures. Create (or assign) a structure for one test employee with a
clean, easy-to-check basic salary (e.g. exactly `3000`), plus one earning
component (e.g. a fixed `500` allowance) and one deduction component (e.g.
a fixed `100` deduction) if the form allows adding components at this
step — otherwise note whatever components are already configured company-
wide and use those numbers instead. The form has an "Effective from" date
field — set it to the **1st of the current month**, not today, so 3.2's
math isn't prorated by a mid-month effective date (a real bug found and
fixed in this same area recently — confirming this field exists, is
editable, and actually controls proration is itself part of this test).
Expect: Structure saves successfully, employee appears assigned to it.

**3.2 — Create a payroll run and check the arithmetic**
Steps: Payroll → Runs → Create a run for the current month. Open the
generated payslip for the test employee from 3.1.
Expect: `Gross Earnings` = basic salary + earning components (e.g.
`3000 + 500 = 3500`, adjusted only if the employee didn't work the full
period — note any proration and factor it in). `Total Deductions` =
deduction components (e.g. `100`) plus anything for unpaid leave/loans if
applicable (should be `0` if the test employee has neither). `Net Pay` =
Gross Earnings − Total Deductions exactly (e.g. `3500 − 100 = 3400`). Any
mismatch between the displayed numbers and this arithmetic is a FAIL —
quote the exact numbers shown.

**3.3 — Recompute doesn't silently change committed numbers**
Steps: Still on the draft run from 3.2, click "Recompute" if available.
Expect: Numbers stay the same (no underlying data changed) or update
consistently with the same arithmetic check as 3.2 — not a random/
inconsistent change.

**3.4 — Finalize locks the run**
Steps: Finalize the run from 3.2/3.3. Try to Recompute again afterward.
Expect: Recompute is no longer available/succeeds, or is explicitly
rejected — a finalized run's numbers shouldn't be editable in place.

---

## Suite 4 — Reports Accuracy

*(Do this after Suite 3, so there's known payroll data to check against.)*

**4.1 — Gross earnings total matches actual payslips**
Steps: Go to `/reports`, switch to the Payroll tab, set the date range to
cover the payroll run from Suite 3. Note the "Gross Earnings" figure shown.
Steps: Manually add up the `Gross Earnings` from every payslip in that
run.
Expect: The report's total equals your manual sum exactly.

**4.2 — Turnover rate reflects actual offboardings**
Steps: If there's an easy way to complete an offboarding for a test
employee (Offboarding → mark a case as completed, exit type resignation or
termination), do so for exactly one employee out of a known total headcount
N. Go to `/reports`, note the Turnover Rate shown for a window that
includes today.
Expect: The displayed rate equals `round((1 / N) * 1000) / 10` percent
(e.g. 1 offboarding out of 20 employees = `5.0%`). If it doesn't match,
note both numbers exactly (displayed value, and your expected calculation
with the N and window you used).

**4.3 — Present rate reflects actual attendance**
Steps: Check in/out for a small number of test employees today (or use
existing attendance data from earlier testing if available). Go to
`/reports`, Attendance tab, note "Present Rate" for a window including
today.
Expect: Matches `round((present records / total attendance records in
window) * 1000) / 10` percent based on what you can verify was actually
recorded. Note both numbers if they don't match.

---

## Suite 5 — Notifications Fire Correctly

**5.1 — Leave approval notifies the employee**
Steps: Log in as an `employee`, submit a leave request. Log in as
`manager`/`hr`/`company_admin`, approve it. Log back in as the employee,
check the notification bell.
Expect: A new notification appears along the lines of "Your leave request
was approved."

**5.2 — Leave rejection notifies the employee**
Steps: Same as 5.1 but reject the request instead.
Expect: A notification appears indicating rejection, distinct wording from
the approval one.

**5.3 — Asset assignment notifies the employee**
Steps: As `company_admin`/`hr`, go to Company → Assets, assign an asset to
a test employee. Log in as that employee, check notifications.
Expect: A new notification about the asset assignment appears.

**5.4 — Published policy notifies active employees**
Steps: As `company_admin`/`hr`, go to Company → Policies, publish a new
policy (or publish a draft one if it exists). Log in as any active
employee in that company, check notifications.
Expect: A new notification about the policy appears.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact URL
visited, the exact numbers seen vs. expected, and the exact error (or lack
of one) observed. Flag anything in Suite 1 or Suite 2 that fails as
**high severity** — those are permission/data-isolation gaps, not cosmetic
bugs.
