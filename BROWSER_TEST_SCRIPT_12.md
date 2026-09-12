# HR Management System — Browser QA Test Script 12 (Regression: Money Validation + Approval Chains, Benefits/Salary Components Admin, Payslips, Employee Requests)

Hand this whole file to a Claude agent that has browser/computer-use access.
Suite 1 re-verifies the money-field overflow fix from Script 11. Suites
2–6 cover five areas untouched (or only partly touched) by any prior
script: Approval Chains configuration, the admin side of Company Benefits
(creating/editing/deleting plans, not the employee enrollment side already
tested in Script 7), Salary Components admin CRUD, My Payslips, and the
generic Employee Requests feature (a distinct request type from Leave/
Expense/Benefit/Time Entry, not an aggregator of them). Follow each case's
"Steps" exactly and compare against "Expect". Note PASS/FAIL for each,
with a one-line note on any FAIL. Don't stop after one failure — note it
and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–11:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- Eddie Employee should still report to Mona Manager per earlier scripts'
  setup — if that's been undone, redo it (Employees → Eddie Employee →
  Manager → Mona Manager → save). Suite 2 specifically needs this
  reporting relationship to test the manager-approval step.

---

## Suite 1 — Regression Check (money validation fix from Script 11)

**1.1 — Oversized expense amount is now rejected cleanly**
Steps: As `employee.compa@test.com`, go to `/expenses` → New expense,
enter `99999999999999` as the Amount, fill the rest, try to submit.
Expect: A clear validation message like "Amount can't exceed
99,999,999.99" — NOT a raw "numeric field overflow" database error. This
reverses the Script 11 finding.

**1.2 — A large but legitimate amount still works**
Steps: Enter `50000` as the Amount instead (a big but real expense),
submit.
Expect: Succeeds normally — the fix must not have made ordinary
large-ish amounts harder to enter.

**1.3 — Same check on a loan principal**
Steps: As `hr`/`company_admin`, `/payroll/loans` → New loan, try
`9999999999999` as Principal amount.
Expect: Clean validation rejection, no raw database error.

---

## Suite 2 — Approval Chains

**2.1 — Find the settings page**
Steps: As `hr`/`company_admin`, go to `/company/approval-chains`.
Expect: A list of request types (Leave, Expenses, Offboarding, Time
Entries, Profile Changes, Employee Requests, Benefit Claims). Only
**Leave** and **Expenses** have an editable dropdown; the other five show
a "Fixed" badge and can't be changed.

**2.2 — Change Leave's approval chain to two steps**
Steps: On the Leave row, change the preset to "Manager, then Admin/HR".
Expect: Applies immediately (no separate save button), toast "Approval
chain updated".

**2.3 — Manager's approval on a non-final step doesn't finalize it**
Steps: As `employee.compa@test.com` (Eddie), submit a new leave request.
As `manager.compa@test.com` (Mona, his manager), find it on
`/leave/team` and approve it.
Expect: The request does NOT show as "Approved" yet — it should still
read "Pending" (or equivalent), since the manager's approval only
advances to the next step in a 2-step chain, it doesn't finalize it.

**2.4 — Admin/HR's approval on the final step does finalize it**
Steps: As `hr.compa@test.com`, find that same leave request and approve
it.
Expect: NOW it shows as "Approved" — the second (final) step actually
changes the visible status.

**2.5 — Admin/HR can always finalize immediately, skipping steps**
Steps: Submit a second leave request as Eddie. This time, as
`hr.compa@test.com` directly (skip the manager step entirely), approve
it right away.
Expect: Approves immediately — Admin/HR can finalize a request at any
point in the chain, not just at its official final step.

**2.6 — Revert the chain back**
Steps: Set Leave's preset back to "Manager only" (or whatever it was
before 2.2), to avoid affecting any other test script.
Expect: Applies cleanly.

---

## Suite 3 — Company Benefits Plan Management (Admin Side)

**3.1 — Create a new plan**
Steps: As `hr`/`company_admin`, go to `/company/benefits` → Plans tab,
click "New plan". Fill in Name, Type "Health", Employee cost/mo `50`,
Employer cost/mo `150`, leave Annual limit blank, Status "Active". Submit
"Create plan".
Expect: New plan appears, status "Active".

**3.2 — Edit the plan**
Steps: "⋮" menu → Edit on that plan. Change the Employee cost to `60`.
Save.
Expect: Toast "Plan updated"; new cost reflected in the list.

**3.3 — Delete a plan with NO enrollment history**
Steps: Delete that same plan (nobody has enrolled in it yet) via "⋮" →
Delete → confirm.
Expect: Toast appears; the plan is genuinely gone from the list (hard
deleted), not just marked inactive.

**3.4 — Delete a plan WITH enrollment history falls back to deactivation**
Steps: Create another new plan. As an employee, enroll in it (`/benefits`
→ Enroll). As `hr`/`company_admin`, try to delete that plan.
Expect: Same success toast as 3.3, BUT the plan does NOT disappear —
check its Status badge afterward: it should now read "Inactive" rather
than being removed, since someone has enrollment history against it.

---

## Suite 4 — Salary Components Admin CRUD

**4.1 — Create a new component**
Steps: As `hr`/`company_admin`, go to `/company/salary-components`, click
"New component". Name it, Type "earning", Calculation "fixed amount",
leave Active checked. Submit "Create component".
Expect: New component appears in the list.

**4.2 — Edit it**
Steps: "⋮" → Edit, change Calculation to "% of basic". Save.
Expect: Toast "Saved" (or equivalent); change reflected.

**4.3 — Delete an unused component works**
Steps: Delete that same component (not yet used in any salary structure)
via "⋮" → Delete → confirm.
Expect: Genuinely removed from the list.

**4.4 — Delete a component that's IN USE fails with a clear error**
Steps: Create another component. Go to `/payroll/salary-structures`, add
it to an employee's structure with some value, save. Go back to
`/company/salary-components`, try to delete that component.
Expect: A clear error message (not a raw database error) explaining it's
in use and should be deactivated instead — and unlike Benefit Plans, this
does NOT silently fall back to deactivation; nothing changes until you
manually edit it and uncheck Active.

**4.5 — Deactivating doesn't break the existing structure/payroll**
Steps: Edit that in-use component, uncheck Active, save. Go to
`/payroll/salary-structures` for that employee.
Expect: The component's item is still shown on their structure (existing
data isn't deleted), but it no longer appears as a pickable option when
adding a NEW component to some other structure. Run or view a payroll
calculation involving that employee if convenient — it should still
calculate that component's contribution correctly.

---

## Suite 5 — My Payslips

**5.1 — Payslip list shows up for an employee with pay history**
Steps: As `employee.compa@test.com` (or another employee with at least
one payslip from earlier scripts' payroll runs), go to `/payslips`.
Expect: A table listing at least one payslip, with Period, Gross,
Deductions, Net pay, and Status columns — even a still-Draft run's
payslip should appear (this page isn't filtered to only finalized/paid).

**5.2 — Payslip detail breakdown**
Steps: Click the detail icon on any payslip row.
Expect: A dialog opens showing Basic salary, each earning/deduction line
item (deductions labeled "{name} (deduction)"), a Net pay total, and a
"Paid / working days" line (e.g. "20 / 22").

**5.3 — Empty state for an employee with no pay history**
Steps: If you have access to a fresh test employee who's never been in a
pay run, check their `/payslips`.
Expect: A clear "No payslips yet" empty state, not a blank page or error.

---

## Suite 6 — Generic Employee Requests

*(Distinct from Leave/Expense/Benefit/Time Entry — its own request type
with its own types like "ID Card Reissue".)*

**6.1 — Submit a request as a draft, then submit it**
Steps: As the employee, go to `/requests`, click "New request". Pick
Type "Equipment Request", Title "New laptop charger", click "Save as
draft" first.
Expect: Appears with status "Draft". Edit/submit/delete icons available.
Click the submit (send) icon.
Expect: Status changes to "Submitted".

**6.2 — HR reviews and approves it**
Steps: As `hr.compa@test.com`, go to `/requests/review`, find that
request (search by the employee's name if needed), click it to open the
read-only detail dialog first.
Expect: Detail dialog shows the title/description correctly. Close it,
then click the check icon to approve, add an optional note, confirm.
Expect: Toast "Request approved"; status updates.

**6.3 — Submit and reject a second request**
Steps: As the employee, submit a second request (any type). As HR,
reject it with a note this time.
Expect: Status becomes "Rejected", review notes visible in the detail
dialog.

**6.4 — Withdraw a submitted (not yet reviewed) request**
Steps: As the employee, submit a third request. Before HR reviews it,
use the withdraw (undo) icon on it.
Expect: Toast "Request withdrawn to draft"; status returns to "Draft",
editable again.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and the exact message or state seen vs. expected. Flag Suite
2.3/2.4 as **high priority** if the multi-step chain doesn't actually
gate the final status correctly (that's the core mechanism the whole
approval-chains feature depends on) — and flag Suite 3.4/4.4 as
**high priority** if either deletion path corrupts or silently loses data
instead of behaving as described.
