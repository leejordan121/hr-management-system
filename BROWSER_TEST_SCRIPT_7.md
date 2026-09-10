# HR Management System — Browser QA Test Script 7 (Expenses, Benefits, Time Entries, Assets/Property, Super-Admin, Notifications/Audit/Permissions)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is a follow-up to Scripts 1–6, none of which touched any of these six
areas at all: Expenses, Benefits, Time Entries, Company Assets/Property,
the Super-Admin companies/inquiries pages, and the Notifications center /
Audit Logs / Roles & Permissions pages. Follow each case's "Steps" exactly
and compare against "Expect". Note PASS/FAIL for each, with a one-line note
on any FAIL. Don't stop after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–6:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- **Suite 5 needs a `super_admin` account.** If you don't have credentials
  for one, ask whoever's coordinating this to set one up, and skip that
  suite with a note if unavailable.

---

## Suite 1 — Expenses

**1.1 — Submit an expense claim**
Steps: As `employee.compa@test.com`, go to `/expenses`, click "New
expense". Pick a Category, enter an Amount and Date, a Description, and
attach a small receipt file. Click "Submit" (not "Save as draft").
Expect: New row appears with status "Submitted".

**1.2 — Manager approves it**
Steps: As `manager.compa@test.com`, go to `/expenses/team`, find that
claim, click the green check icon, add an optional note, confirm
"Approve".
Expect: Status changes to "Approved".

**1.3 — Only admin/HR can mark it paid, not a manager**
Steps: Still as the manager, look for a "mark as paid" action on that
approved claim.
Expect: No such action is available to a manager. Log in as
`hr.compa@test.com`, confirm a "mark as paid" (banknote icon) IS available
there, and use it.
Expect: Status changes to reflect "Paid".

**1.4 — Draft can be withdrawn/edited, submitted can be withdrawn back**
Steps: As the employee, create a second expense but click "Save as draft"
instead of "Submit". Confirm you can edit or delete it from draft. Then
submit it, and use the withdraw (undo) icon to pull it back to draft.
Expect: Each transition works with a toast, no errors.

---

## Suite 2 — Benefits

**2.1 — Enroll in a plan**
Steps: As the employee, go to `/benefits`. If not already enrolled in
any plan, click "Enroll" on one, pick a Coverage level, confirm.
Expect: Enrollment succeeds; "Change coverage"/"Waive" options now appear
for that plan instead of "Enroll".

**2.2 — New claim is blocked without an enrollment, works with one**
Steps: Scroll to "My Claims", confirm "New claim" is enabled now that
you're enrolled. Click it, pick the enrolled plan, enter an amount and
date, submit ("Save & submit").
Expect: New claim appears with status "Submitted".

**2.3 — HR approves the claim (manager should NOT have this page)**
Steps: As `manager.compa@test.com`, try to navigate directly to
`/benefits/review`.
Expect: Redirected away — this review page is admin/HR only, unlike
Expenses' team review which managers can access.
Steps: As `hr.compa@test.com`, go to `/benefits/review`, find the claim,
approve it with an optional note.
Expect: Status changes to "Approved".

**2.4 — Waive and resume a plan**
Steps: As the employee, on `/benefits`, click "Waive" on the enrolled
plan, confirm. Then click "Resume".
Expect: Both actions succeed with no error; enrollment status reflects
each change.

---

## Suite 3 — Time Entries

*(This is a separate manual hour-logging feature from Attendance
check-in/check-out — don't confuse the two.)*

**3.1 — Log and submit a time entry**
Steps: As the employee, go to `/time-entries`, click "New time entry".
Pick a Date, enter Hours (e.g. 4.5), a Description, leave Task as "No
specific task" or pick one if available. Click "Save & submit".
Expect: New row appears with status "Submitted", hours shown as entered.

**3.2 — Manager cannot review time entries (HR/admin only)**
Steps: As `manager.compa@test.com`, try navigating directly to
`/time-entries/review`.
Expect: Redirected away — unlike Expenses, Time Entries review excludes
managers entirely.
Steps: As `hr.compa@test.com`, go to `/time-entries/review`, find the
entry, reject it with a note this time (test the rejection path, not just
approval).
Expect: Status changes to "Rejected".

**3.3 — Rejected entry can be edited and resubmitted**
Steps: As the employee, find the rejected entry.
Expect: There's a way to get it back to an editable/draft-like state and
resubmit it (confirm whatever the actual mechanism is — edit icon,
withdraw, or a resubmit action — and note which one it turned out to be).

---

## Suite 4 — Company Assets & Property

*(These are two distinct features — Assets are assigned to individual
employees with a lifecycle; Property is general inventory tied to a
branch/department, never assigned to a person. Don't treat them as the
same thing.)*

**4.1 — Create and assign an asset**
Steps: As `hr`/`company_admin`, go to `/company/assets`, click "New
asset". Fill in an Asset tag, Name, Category. Submit "Create asset". Open
the new asset's row, click "Assign", pick an employee, confirm.
Expect: Asset status becomes "Assigned" to that employee; the status
dropdown becomes disabled while assigned.

**4.2 — Return the asset**
Steps: Open that assigned asset again, click "Return", optionally note
its condition, confirm.
Expect: Status returns to "Available"; the status dropdown becomes
editable again.

**4.3 — Create a property item (no employee assignment)**
Steps: Go to `/company/property`, click "New item". Fill in a Name,
Category, Quantity. Submit "Create item".
Expect: New item appears in the list. Confirm there is no "assign to
employee" action anywhere for this item — that concept doesn't exist for
Property, only for Assets.

**4.4 — Edit and delete a property item**
Steps: On that item's "⋯" menu, click Edit, change the Quantity, save.
Then delete it via the same menu.
Expect: Both succeed with no error.

---

## Suite 5 — Super-Admin: Companies & Inquiries

*(needs a super_admin login — skip with a note if unavailable)*

**5.1 — Create a company**
Steps: Log in as super_admin. Go to `/super-admin/companies`, click "New
company". Enter a Company name (confirm the Slug auto-fills from it).
Submit "Create company".
Expect: New company appears in the list with status "Active".

**5.2 — Deactivate and reactivate a company**
Steps: Click "Deactivate" on that new company. Confirm the badge changes
to "Inactive". Click the button again (now "Activate").
Expect: Both toggles work; badge reflects each state correctly.

**5.3 — Edit a company's profile from the detail page**
Steps: Click the company's name to open its detail page. Change some
field in the General or Contact section. Click "Save changes".
Expect: Saves successfully — this is the same editable profile form used
elsewhere, just accessed from the super-admin side.

**5.4 — Contact inquiries**
Steps: Go to `/super-admin/inquiries`. If empty, submit a message via the
public `/contact` page first (fill in name/work email/company/message),
then come back.
Expect: The submitted inquiry appears with status "New". Click "Mark
reviewed" — status changes to "Reviewed". Click again ("Mark new") —
status reverts.

---

## Suite 6 — Notifications Center, Audit Logs, Roles & Permissions

**6.1 — Notification preferences**
Steps: As any role, go to `/notifications`, click "Preferences". Toggle
off one category (e.g. "Announcements"), save.
Expect: Saves without error; dialog closes.

**6.2 — Mark all read**
Steps: With at least one unread notification present, click "Mark all
read" on `/notifications`.
Expect: All notifications show as read; the button disappears or
disables once there's nothing left to mark.

**6.3 — Clicking a notification navigates to its link**
Steps: Click on any notification that has an associated link (e.g. one
generated from an approval decision earlier in this script).
Expect: Navigates to the relevant page (e.g. the expense/claim/entry it
refers to), and it's marked read.

**6.4 — Audit log filters**
Steps: As `hr`/`company_admin`, go to `/company/audit-logs`. Try the
search box with an actor's name, then the Type select, then the Action
select (e.g. "Created"), then change the time window (e.g. to "Last 7
days").
Expect: Each filter narrows the list appropriately with no error; a row
click opens a detail dialog showing actor, timestamp, and a JSON diff.

**6.5 — Roles & Permissions is genuinely read-only**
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
button, and what you saw instead of what was expected. Flag as **high
severity** any case where a role that should be excluded (manager on
Benefits/Time Entries review in Suites 2.3/3.2, or any edit capability
found in Suite 6.5) is actually able to access or act on something it
shouldn't.
