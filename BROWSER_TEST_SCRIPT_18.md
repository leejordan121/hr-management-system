# HR Management System — Browser QA Test Script 18 (New: Module 8b Phase 1 — Shift Assignment History & Manager Shift-Change Requests)

Hand this whole file to a Claude agent that has browser/computer-use access.
The backend for this feature (the `employee_shift_assignments` history
table, `shift_change_requests`, RLS, and the generic approval engine's new
`shift_change` branch) has already been verified directly against the
database — duplicate-pending blocking, approval side effects, future-dating,
self-approval prevention, and a full regression of every other approval
flow all passed there. This script is specifically about what can only be
checked in a real browser: the actual submit/review/approve UI, sidebar
navigation, notifications, and how a shift change and a deactivated shift
actually display on screen. Follow each case's "Steps" exactly and compare
against "Expect". Note PASS/FAIL for each, with a one-line note on any
FAIL. Don't stop after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from prior scripts:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- Eddie Employee already reports to Mona Manager (`manager_id` set) from
  prior test data setup — no change needed there.
- **Prerequisite — you need two shifts to test a change between them.**
  Log in as `hr.compa@test.com`, go to `/company/shifts`. If there's only
  one shift ("Morning Shift", 9:00–5:00), click "New shift" and create a
  second one: name it "Evening Shift", start 13:00, end 21:00, working
  days Mon–Fri, grace 15 minutes, Active. If two or more already exist,
  skip this and just use whichever two are there (adjust names in the
  steps below accordingly).
- **Prerequisite — Eddie needs a starting shift.** Still as HR, go to
  `/employees`, open Eddie Employee's profile, edit it, and set his
  "Shift" field to "Morning Shift" if it isn't already set. Save.
- This script mutates real shift assignments, a shift's active flag, and
  possibly a manager relationship (Suite 6). Suite 9 (Cleanup) restores
  everything — do not skip it.

---

## Suite 1 — Navigation

**1.1 — Manager sees "Shift Requests" in the sidebar**
Steps: Log in as `manager.compa@test.com`. Look at the left sidebar.
Expect: A "Shift Requests" nav item is present and links to
`/shift-requests`.

**1.2 — HR/admin land on the review queue instead**
Steps: Log in as `hr.compa@test.com`. Navigate directly to
`/shift-requests` (type the URL).
Expect: Redirected to `/shift-requests/review` instead (HR/admin have no
self-service submission use for this page). Repeat as
`admin.compa@test.com` — same redirect.

**1.3 — Team Attendance has a "Request Shift Change" button for managers only**
Steps: As `manager.compa@test.com`, go to `/attendance/team`.
Expect: A "Request Shift Change" button is visible near the date picker.
Steps: Now log in as `employee.compa@test.com` and go to `/attendance`
(the personal page, not `/attendance/team` — Eddie can't reach the team
page). Confirm there's no shift-change request control anywhere on his
own attendance page.
Expect: No such control for a plain employee.

---

## Suite 2 — Manager Submits a Shift-Change Request

**2.1 — Submit a request for Eddie**
Steps: Log in as `manager.compa@test.com`. Go to `/shift-requests` (or
click the button from 1.3). Under "Your Team", find Eddie Employee and
click "Request Shift Change". In the dialog, choose "Evening Shift" as
the new shift, pick an effective date a few days in the future (e.g. 5
days out), optionally add a reason like "Covering evening coverage gap",
submit.
Expect: A success toast. The dialog closes. Under "Your Requests" below,
a new row appears: Eddie Employee · Morning Shift → Evening Shift · the
date you picked · status "Pending", with a "Cancel" action available.

**2.2 — It shows up in HR's review queue**
Steps: Log in as `hr.compa@test.com`, go to `/shift-requests/review`.
Expect: The same request appears: employee "Eddie Employee", shift
change "Morning Shift → Evening Shift", the effective date, requested by
"Mona Manager", status "Pending", with approve/reject icon buttons.

**2.3 — It also shows up in the generic Approvals inbox**
Steps: Still as HR, go to `/approvals`.
Expect: A row for Eddie Employee summarizing "Morning Shift → Evening
Shift · [date]" appears alongside any other pending approvals. This
must be the exact same pending request as 2.2, not a duplicate.

---

## Suite 3 — HR Approves (Future-Dated — Doesn't Apply Early)

**3.1 — Approve from the review page**
Steps: On `/shift-requests/review` as HR, click the checkmark (approve)
button on Eddie's request. In the confirmation dialog, optionally add a
note, click "Approve".
Expect: Success toast. The row's status changes to "Approved" (it moves
out of the pending group but stays visible in the list).

**3.2 — Eddie's CURRENT shift is unchanged today**
Steps: As HR, open Eddie Employee's profile (`/employees` → Eddie →
Edit, or view mode if that's default).
Expect: His "Shift" field still shows "Morning Shift" — the approved
change is future-dated and must not apply before its effective date.

**3.3 — Eddie's dashboard shows the upcoming change**
Steps: Log in as `employee.compa@test.com`, go to the dashboard (`/`).
Expect: A "My Shift" card shows "Morning Shift" as the current value,
with a description noting the upcoming change to "Evening Shift" on the
date you picked (something like "Changing to Evening Shift on [date]").

**3.4 — Both parties are notified**
Steps: Still as Eddie, open the notifications bell (or `/notifications`).
Expect: A notification reading something like "Your shift change
request was approved" is present, linking back to Team Attendance.
Steps: Log in as `manager.compa@test.com`, check her notifications too.
Expect: A notification reading something like "The shift change request
you submitted was approved" is present for her as well.

**3.5 — Approvals inbox no longer shows it as pending**
Steps: As HR, go to `/approvals`.
Expect: Eddie's shift-change row is gone from the pending list (it's
decided now).

---

## Suite 4 — HR Rejects a Request

**4.1 — Manager submits a second request**
Steps: As `manager.compa@test.com`, go to `/shift-requests`. Submit
another request for Eddie — this time back to "Morning Shift", any
future effective date, reason "Testing rejection".
Expect: Appears under "Your Requests" as "Pending".

**4.2 — HR rejects it**
Steps: As `hr.compa@test.com`, go to `/shift-requests/review`, click the
X (reject) button on this new request, add a note like "Not needed right
now", submit.
Expect: Success toast, status changes to "Rejected".

**4.3 — Rejection doesn't touch Eddie's shift or the earlier approval**
Steps: Check Eddie's profile shift field again, and his dashboard "My
Shift" upcoming line.
Expect: Both are unaffected by the rejection — the upcoming change to
Evening Shift from Suite 3 is still shown; nothing reverted.

**4.4 — Manager sees the rejected status**
Steps: As `manager.compa@test.com`, go to `/shift-requests`.
Expect: The second request shows status "Rejected" under "Your
Requests".

---

## Suite 5 — Manager Cancels Their Own Pending Request, and Duplicate Blocking

**5.1 — Submit, then cancel**
Steps: As `manager.compa@test.com`, submit a third request for Eddie
(any shift, any future date). Confirm it appears as "Pending". Click
"Cancel" on it.
Expect: Toast confirms cancellation; the row's status becomes
"Cancelled" (or it disappears from the pending set — either is fine as
long as it's clearly no longer pending).
Steps: As HR, check `/approvals` and `/shift-requests/review`.
Expect: It's gone from both (cancelling drops the approval-inbox entry
automatically).

**5.2 — Only one pending request per employee at a time**
Steps: As `manager.compa@test.com`, submit a new pending request for
Eddie (don't cancel or wait for a decision this time). While it's still
pending, try to submit ANOTHER request for Eddie.
Expect: Either the "Request Shift Change" action is disabled/blocked
for Eddie while he already has one pending, or submitting a second one
produces a clear error message (not a silent duplicate, not a crash).
Note exactly which behavior you saw.
Steps: Clean this up — as HR, reject or as the manager, cancel whichever
pending request resulted from 5.2, so Eddie has zero pending requests
before continuing.

---

## Suite 6 — Self-Approval Is Blocked (Edge Case)

*This is a deliberately unusual setup — an HR/admin user who is ALSO the
direct manager of the employee they're requesting a change for, trying
to approve their own submission. Restore the manager relationship
exactly as found when done.*

**6.1 — Temporarily make HR Eddie's manager**
Steps: As `admin.compa@test.com` (or HR, whichever can edit employee
records), open Eddie Employee's profile, note his current Manager
(should be Mona Manager — remember this for restoring later), change it
to "HR A" / "Helen HR", save.

**6.2 — Helen submits a request for her own new report**
Steps: Log in as `hr.compa@test.com`. Since she's now Eddie's manager,
check whether `/shift-requests` shows Eddie under "Your Team" (HR
accounts don't normally see this page — this is specifically testing
whether the manager-of-record relationship, not the role, drives visibility here;
if `/shift-requests` redirects her away because her role is `hr`, use the
`/approvals` or `/shift-requests/review` self-approval check in 6.3
instead and note that this particular sub-step doesn't apply for an
HR-role account).
Expect: Note what you observe — this sub-step is informational, not a
pass/fail gate.

**6.3 — HR cannot approve her own submitted request**
Steps: If 6.2 let Helen submit a request as Eddie's manager, stay logged
in as her and try to approve it from `/shift-requests/review` or
`/approvals`. If 6.2 didn't apply, skip to Suite 7 and note this suite
as "not reproducible via UI as HR-role" — that's fine, since the block
is at the decision layer regardless of who submitted it, not specific to
the UI path.
Expect: A clear error message (not a raw database exception, not a
silent success) saying something like "You cannot approve your own
shift change request." The request remains "Pending".

**6.4 — Restore Eddie's manager**
Steps: As `admin.compa@test.com`, open Eddie Employee's profile again,
set his Manager back to "Mona Manager", save. Also cancel/clean up any
leftover pending request from this suite (as HR, via
`/shift-requests/review` — HR/admin can reject any pending request
regardless of who it's for).

---

## Suite 7 — Deactivated Shift Doesn't Break an Assigned Employee

**7.1 — Deactivate the shift Eddie is on**
Steps: Wait for Eddie's Evening Shift change (from Suite 3) to actually
matter here — for this suite, work with whichever shift is CURRENTLY his
in the profile (should still show "Morning Shift" per 3.2/4.3, since the
Evening Shift change is future-dated and hasn't arrived yet). As HR, go
to `/company/shifts`, edit "Morning Shift", uncheck "Active", save.
Expect: Morning Shift now shows an "Inactive" badge in the list.

**7.2 — Eddie's own profile still shows it correctly**
Steps: As HR, open Eddie Employee's profile / edit form again.
Expect: The "Shift" dropdown still shows "Morning Shift" as his current
selection — it does NOT go blank, does NOT silently switch to another
shift, and does NOT throw an error on the page.

**7.3 — But it's no longer offered for a DIFFERENT employee**
Steps: Still as HR, open a different employee's profile who is NOT
currently on Morning Shift (e.g. Mona Manager's own profile, or any
other employee not assigned to it), open the Shift dropdown.
Expect: "Morning Shift" does NOT appear as a selectable option (it's
inactive and this employee isn't already on it) — only active shifts
plus whatever shift that specific employee already has, per the same
rule.

**7.4 — Eddie's dashboard "My Shift" card still renders normally**
Steps: Log in as `employee.compa@test.com`, check the dashboard.
Expect: "My Shift" still shows "Morning Shift" with no error, blank
state, or crash, alongside the still-pending upcoming Evening Shift
line from Suite 3.

**7.5 — Reactivate it**
Steps: As HR, go back to `/company/shifts`, edit "Morning Shift", check
"Active" again, save.
Expect: Badge returns to "Active".

---

## Suite 8 — Effective Date Arrives (Optional, Only If Convenient)

*Skip this suite entirely if you can't easily manipulate the system
clock or wait several real days — it's a nice-to-have confirmation, not
a blocker. Note it as "skipped" if so.*

**8.1 — Confirm the shift actually switches on the effective date**
Steps: If you can advance to (or the effective date from Suite 3 has
naturally arrived by), check Eddie's profile shift field and his
dashboard "My Shift" card again.
Expect: Both now show "Evening Shift" as current, with no upcoming line
remaining.

---

## Suite 9 — Cleanup (Required)

Steps, in order:
1. As HR/admin, confirm Eddie Employee's Manager is back to "Mona
   Manager" (from Suite 6 — verify this even if Suite 6 didn't fully
   apply to your account, in case you changed it while exploring).
2. As HR/admin, confirm "Morning Shift" is Active (from Suite 7).
3. As HR or the manager, confirm Eddie has zero pending shift-change
   requests left over (`/shift-requests/review` as HR should show none
   with status "Pending" for Eddie).
4. Leave Eddie's actual current/upcoming shift assignment as-is (the
   Evening Shift change from Suite 3 approved and future-dated) — this
   doesn't need to be undone; it's a legitimate approved change, not
   corrupted test data, and future scripts can treat it as Eddie's real
   state going forward.
5. If you created a new "Evening Shift" in the Prerequisite step and it
   didn't already exist, leave it — it's now legitimately in use by
   Eddie's approved change from Suite 3 and other tests may reuse it.

Expect: All four accounts (admin/hr/manager/employee) can log in and
navigate normally with no leftover error states.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected.

Flag as **high severity**:
- Suite 3.2 failing in the direction of Eddie's shift changing BEFORE
  its effective date — that's Module D's "never apply a future-dated
  change early" correctness rule breaking.
- Suite 6.3 failing in the direction of a self-approval actually
  succeeding — that's the guard added specifically to prevent an HR
  person from rubber-stamping their own request.
- Suite 7.2 failing in the direction of Eddie's shift field going blank,
  erroring, or silently changing — that's the exact pre-existing bug
  this feature's Phase 1 was supposed to fix.
- Suite 5.2 failing in the direction of TWO pending requests for the
  same employee actually being accepted (a genuine duplicate, not just
  a confusing UI) — that's the one-pending-per-employee constraint
  breaking.

Everything else (exact toast wording, exact notification phrasing,
whether Suite 6.2's manager-of-record edge case is even reachable
through the current UI for an HR-role account) is normal severity — note
it, don't block on it.
