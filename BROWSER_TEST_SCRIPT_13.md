# HR Management System — Browser QA Test Script 13 (Regression: Payslips + Salary Components — New: Calendar, My Profile, Consolidated Approvals)

Hand this whole file to a Claude agent that has browser/computer-use access.
Suite 1 re-verifies the two bugs fixed after Script 12. Suites 2–4 cover
three areas untouched (or only lightly touched) by any prior script: the
Calendar page, the general "My Profile" edit page (not the already-tested
`/profile/security`), and actually approving/rejecting from the
consolidated Approvals inbox rather than just searching it. Follow each
case's "Steps" exactly and compare against "Expect". Note PASS/FAIL for
each, with a one-line note on any FAIL. Don't stop after one failure —
note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–12:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- Eddie Employee should still report to Mona Manager per earlier scripts'
  setup — if that's been undone, redo it (Employees → Eddie Employee →
  Manager → Mona Manager → save).

---

## Suite 1 — Regression Check (fixes made after Script 12)

**1.1 — My Payslips shows Period and Status correctly**
Steps: As `employee.compa@test.com`, go to `/payslips`.
Expect: Every row shows an actual Period (e.g. "Sep 2026") and Status
badge (e.g. "Finalized") — not blank "—" cells like before.

**1.2 — Deactivated salary component still shows on an employee who has it**
Steps: As `hr`/`company_admin`, find a salary component that's currently
inactive but is still assigned to some employee's salary structure (reuse
one from Script 12's Suite 4 if it still exists, or deactivate a
currently-used one now). Open that employee's salary structure Edit
dialog.
Expect: The component's line item is still visible in the editor, labeled
something like "(inactive — kept because this employee already has it)"
— not silently missing.

---

## Suite 2 — Calendar

**2.1 — View the calendar and navigate months**
Steps: As any role, go to `/calendar`. Note the current month shown. Click
the previous-month arrow, then the next-month arrow twice.
Expect: The month/year label updates correctly each time with no error;
a "Today" link appears whenever you're not viewing the current month, and
clicking it returns you to it.

**2.2 — Click a day to see its entries**
Steps: Click on any day cell in the grid — pick one you know has
something on it if possible (e.g. today, if someone's on leave).
Expect: A dialog opens titled with the full date (e.g. "Friday, September
11, 2026"), listing entries for that day, or a clear "nothing on the
calendar" message if there's genuinely nothing.

**2.3 — Admin/HR creates a company event**
Steps: As `hr`/`company_admin`, click "New event". Fill in a Title, pick
today's date, leave Branch/Department empty (company-wide), submit
"Create event".
Expect: New event appears on that day in the grid, and shows up when you
click into that day's detail dialog.

**2.4 — Non-admin/hr cannot create or edit events**
Steps: As `manager.compa@test.com` or `employee.compa@test.com`, go to
`/calendar`.
Expect: No "New event" button visible, and no edit/delete menu on any
event entry — read-only for these roles.

**2.5 — Edit and delete the event**
Steps: Back as `hr`/`company_admin`, find that event's "⋯" menu, click
Edit, change the title, save. Then delete it via the same menu (confirm
the delete dialog).
Expect: Both succeed; the event no longer appears after deletion.

---

## Suite 3 — My Profile (General, Not Security)

**3.1 — Edit personal info fields**
Steps: As `employee.compa@test.com`, go to `/profile`. Fill in or change
Phone, Address, City, Emergency contact name, and Emergency contact
phone. Click "Save changes".
Expect: Toast "Profile updated"; values persist after a reload.

**3.2 — Change photo**
Steps: Click "Change photo", pick any small image file.
Expect: Button shows "Uploading..." briefly, then toast "Photo updated";
the new avatar is visible.

**3.3 — First-time date of birth saves immediately**
Steps: If Date of birth is currently blank, set it and save.
Expect: Saves immediately, no approval-pending state — this is only
required for CHANGING an already-set date of birth.

**3.4 — Changing an already-set date of birth requires HR approval**
Steps: Now try to change that same date of birth to a different date and
save.
Expect: Toast says something like "Saved. Your date of birth change is
pending HR approval." — NOT applied immediately. The field becomes
disabled and shows the pending date with a "Withdraw" button.

**3.5 — Withdrawing the pending date-of-birth change**
Steps: Click "Withdraw" on that pending change.
Expect: Toast "Change request withdrawn"; the field becomes editable
again, still showing the original (unchanged) date.

**3.6 — Approving it through HR actually changes it**
Steps: Repeat 3.4 to create a new pending date-of-birth change. As
`hr.compa@test.com`, find and approve this profile change request
(via `/approvals` or wherever Profile Changes review happens for this
company's current approval chain). As the employee again, check `/profile`.
Expect: The date of birth now reflects the approved new value, no longer
pending.

---

## Suite 4 — Consolidated Approvals Inbox (Real Actions, Not Just Search)

**4.1 — All 7 request types can appear here**
Steps: As `hr.compa@test.com`, go to `/approvals`. If the list is empty,
submit at least one pending item of a type not already covered elsewhere
in this script (e.g. a new expense claim as the employee) so there's
something to test against.
Expect: Pending items show a Type badge (Leave / Expenses / Offboarding /
Time Entries / Profile Changes / Employee Requests / Benefit Claims) —
confirm at least 2-3 different types are visible if you have data for
them.

**4.2 — Approving from this inbox is a real action**
Steps: Pick a pending expense claim (or any type) shown here, click the
check icon, add an optional note, confirm "Approve".
Expect: Toast "Approved"; the item disappears from this inbox. Then
verify on that module's own page (e.g. `/expenses/team` for an expense)
that its status is genuinely "Approved" there too — confirming this
wasn't just a local UI change.

**4.3 — Rejecting from this inbox is also real**
Steps: Pick another pending item, click the X icon, add a note, confirm
"Reject".
Expect: Toast "Rejected"; status changes are reflected on that module's
own page too.

**4.4 — Manager only sees their own team's items here**
Steps: As `manager.compa@test.com`, go to `/approvals`.
Expect: Only items where Mona is the current approver (e.g. Eddie's
requests, if Leave/Expenses are on a "Manager only" or "Manager, then
Admin/HR" chain) appear — not the whole company's pending items.

**4.5 — Empty state text is accurate**
Steps: Clear out all pending items you can (approve/reject everything
visible), then check `/approvals` again.
Expect: "Nothing awaiting your approval" with description text mentioning
all the request types this inbox actually covers (Leave, Expenses,
Offboarding, Time Entries, Profile Changes, Employee Requests, and
Benefit Claims) — not just the first four.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected. Flag Suite 2.4 as
**high severity** if a manager or employee can actually create/edit/delete
a calendar event — that would be a real permission gap. Flag Suite 4.2/4.3
as **high severity** if approving/rejecting from the inbox does NOT
actually change the underlying request's status on its own module page —
that would mean the consolidated inbox is silently non-functional despite
looking like it worked.
