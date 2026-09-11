# HR Management System — Browser QA Test Script 8 (Regression + Finishing Script 7's Interrupted Suites)

Hand this whole file to a Claude agent that has browser/computer-use access.
Script 7 was cut short partway through Suite 4 when the dev server itself
became unresponsive for an extended period (root-caused afterward as a
dev-only Next.js/Turbopack long-running-process issue, not an application
bug — the dev server has since been restarted fresh, so this shouldn't
recur during this run; if it does, note the exact time and what you were
doing when it happened). This script re-verifies the fix made after
Script 7's results, then finishes Suites 4, 5, and 6 from Script 7 exactly
as originally written. Follow each case's "Steps" exactly and compare
against "Expect". Note PASS/FAIL for each, with a one-line note on any
FAIL. Don't stop after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page). The dev server was restarted
  fresh right before this script was written, so it should be in a clean
  state.
- Reuse the same Company A test accounts from Scripts 2–7:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- **Suite 3 (Super-Admin) needs a `super_admin` account.** If you don't
  have credentials for one, ask whoever's coordinating this to set one
  up, and skip that suite with a note if unavailable.

---

## Suite 1 — Regression Check (fix made after Script 7)

**1.1 — Rejected expense can be withdrawn and resubmitted**
Steps: As `employee.compa@test.com`, submit a new expense claim. As
`manager.compa@test.com`, reject it (with a note). As the employee,
find that rejected claim.
Expect: A withdraw (undo) icon is now visible on the rejected row —
click it, confirm it moves back to "Draft" status. Edit it, then submit
it again.
Expect: The whole cycle works with no errors; the claim can be
re-approved normally from there.

**1.2 — Rejected time entry can be withdrawn and resubmitted**
Steps: As the employee, log and submit a time entry. As `hr.compa@test.com`,
reject it. As the employee, find it and use the withdraw icon.
Expect: Same as 1.1 — moves back to Draft, can be edited and resubmitted.

**1.3 — Rejected benefit claim can be withdrawn and resubmitted**
Steps: As the employee (enrolled in a plan per earlier scripts), submit a
benefit claim. As `hr.compa@test.com`, reject it. As the employee, find
it and use the withdraw icon.
Expect: Same pattern — moves back to Draft, editable, resubmittable.

---

## Suite 2 — Company Assets & Property (retry, Script 7 Suite 4)

**2.1 — Create and assign an asset**
Steps: As `hr`/`company_admin`, go to `/company/assets`, click "New
asset". Fill in an Asset tag, Name, Category. Submit "Create asset". Open
the new asset's row, click "Assign", pick an employee, confirm.
Expect: Asset status becomes "Assigned" to that employee; the status
dropdown becomes disabled while assigned.

**2.2 — Return the asset**
Steps: Open that assigned asset again, click "Return", optionally note
its condition, confirm.
Expect: Status returns to "Available"; the status dropdown becomes
editable again.

**2.3 — Create a property item (no employee assignment)**
Steps: Go to `/company/property`, click "New item". Fill in a Name,
Category, Quantity. Submit "Create item".
Expect: New item appears in the list. Confirm there is no "assign to
employee" action anywhere for this item — that concept doesn't exist for
Property, only for Assets.

**2.4 — Edit and delete a property item**
Steps: On that item's "⋯" menu, click Edit, change the Quantity, save.
Then delete it via the same menu.
Expect: Both succeed with no error.

---

## Suite 3 — Super-Admin: Companies & Inquiries (retry, Script 7 Suite 5)

*(needs a super_admin login — skip with a note if unavailable)*

**3.1 — Create a company**
Steps: Log in as super_admin. Go to `/super-admin/companies`, click "New
company". Enter a Company name (confirm the Slug auto-fills from it).
Submit "Create company".
Expect: New company appears in the list with status "Active".

**3.2 — Deactivate and reactivate a company**
Steps: Click "Deactivate" on that new company. Confirm the badge changes
to "Inactive". Click the button again (now "Activate").
Expect: Both toggles work; badge reflects each state correctly.

**3.3 — Edit a company's profile from the detail page**
Steps: Click the company's name to open its detail page. Change some
field in the General or Contact section. Click "Save changes".
Expect: Saves successfully — this is the same editable profile form used
elsewhere, just accessed from the super-admin side.

**3.4 — Contact inquiries**
Steps: Go to `/super-admin/inquiries`. If empty, submit a message via the
public `/contact` page first (fill in name/work email/company/message),
then come back.
Expect: The submitted inquiry appears with status "New". Click "Mark
reviewed" — status changes to "Reviewed". Click again ("Mark new") —
status reverts.

---

## Suite 4 — Notifications Center, Audit Logs, Roles & Permissions (retry, Script 7 Suite 6)

**4.1 — Notification preferences**
Steps: As any role, go to `/notifications`, click "Preferences". Toggle
off one category (e.g. "Announcements"), save.
Expect: Saves without error; dialog closes.

**4.2 — Mark all read**
Steps: With at least one unread notification present, click "Mark all
read" on `/notifications`.
Expect: All notifications show as read; the button disappears or
disables once there's nothing left to mark.

**4.3 — Clicking a notification navigates to its link**
Steps: Click on any notification that has an associated link (e.g. one
generated from an approval decision earlier in this script).
Expect: Navigates to the relevant page (e.g. the expense/claim/entry it
refers to), and it's marked read.

**4.4 — Audit log filters**
Steps: As `hr`/`company_admin`, go to `/company/audit-logs`. Try the
search box with an actor's name, then the Type select, then the Action
select (e.g. "Created"), then change the time window (e.g. to "Last 7
days").
Expect: Each filter narrows the list appropriately with no error; a row
click opens a detail dialog showing actor, timestamp, and a JSON diff.

**4.5 — Roles & Permissions is genuinely read-only**
Steps: Go to `/company/roles-permissions`. Try the "Search modules..."
box (confirm it filters rows). Look for any button, checkbox, or edit
control anywhere on the page besides that search box.
Expect: None exist — this page only ever displays information and lets
you search/filter it client-side; there is no way to change any
permission from here.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected. If the backend
becomes unresponsive again during this run, note the exact time, what
action triggered it, and how long it took to recover — that detail
matters for confirming whether the earlier root cause was actually fully
addressed by the restart, or whether it recurs independent of process
uptime. Flag as **high severity** any case where a plain employee gets an
edit control in Suite 4.5, or a manager reaches a page that should be
super_admin/HR-only.
