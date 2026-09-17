# HR Management System — Combined Browser QA Script (Parts 2–20)

Hand this whole file to a Claude agent that has browser/computer-use
access. This is every browser QA script written for this project so far
(Scripts 2 through 20 — there is no Script 1 as a standalone file),
concatenated into one run, **in their original order**. That order
matters: each script historically assumed everything before it had
already run and left the system in the state it describes, so work
through Parts 2 → 20 top to bottom, not out of order.

For every case in every part: follow "Steps" exactly and compare against
"Expect". Note PASS/FAIL for each, with a one-line note on any FAIL.
Don't stop after one failure — note it and keep going. Some early Parts'
"Regression Check" suites re-verify bugs that were fixed a long time ago;
they should reliably pass by now — if one fails today, treat it as a
genuinely reintroduced bug, not an artifact of stale instructions.

## Master Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- **Company A — "Acme Corp A"** (used throughout almost every part):

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- **Platform `super_admin`** (needed from Part 8 / Script 9 onward — earlier
  parts that ask for one should be skipped with a note if unavailable,
  since real credentials for this only exist from Part 8 on):

| Role | Email | Password |
|---|---|---|
| `super_admin` | `superadmin@test.com` | `TestPass1234` |

- **Company B — "Beta Corp B"** (only needed once, as a cross-company
  isolation *target* in Part 2 → Suite 2 — you never log into Company B
  itself, just paste these URLs while logged into Company A):
  - Employee profile: `/employees/ff268d4f-ff9d-4d4b-af6d-bd8302206554`
    (Betty Beta, `betty.compb@test.com`)
  - Payroll run: `/payroll/runs/e667e112-1016-4a56-8375-7c70da14bb5f`
  - If either login/ID fails (e.g. the database was reset), set up a
    second throwaway company yourself and substitute its data.

- **One-time relationship setup needed from Part 3 (Script 4) onward**:
  Eddie Employee must report to Mona Manager. Log in as `company_admin`,
  go to Employees → Eddie Employee → set Manager to Mona Manager → save.
  Leave this in place for the rest of the run — many later parts depend
  on it and will tell you to redo it if it's ever missing.

- Password rule anywhere you create a new account in this run: at least
  10 characters, one letter, one number.

### Critical stateful actions in this run — do not skip or abandon partway

A few suites below temporarily put the system into a state that breaks
*other* parts of this same script if left unfinished. If you get
interrupted during one of these, say so loudly and explicitly in your
report rather than silently moving on:

- **Part 9 (Script 10), Suite 2–4**: temporarily changes Company A's
  payroll cutoff day away from "Calendar month". Suite 4 reverts it —
  every part before and after assumes calendar-month billing.
- **Part 13 (Script 14), Suite 3**: enrolls real TOTP 2FA on
  `employee.compa@test.com`. Step 3.8 disables it again — every other
  part logs into this account expecting a plain password, no MFA prompt.
- **Part 17 (Script 18)** and its shift-request/attendance-policy state
  changes are additive and self-documenting; nothing there blocks later
  parts if left as-is.
- Any part that mentions restoring a setting "so it doesn't affect any
  other test script" — treat that revert step as mandatory, not optional
  cleanup.

---

# Part 2 — Permissions, Isolation, Payroll & Report Accuracy

*(Original: Script 2)*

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

## Suite 2 — Cross-Company Data Isolation

*(Uses Company B's data from Master Setup.)*

**2.1 — Can't view another company's employee by URL**
Steps: Log in as Company A's `company_admin`. Take Company B's employee
profile URL and paste it directly into the address bar while still
logged into Company A.
Expect: A 404 / "not found" page — not Company B's employee data.

**2.2 — Can't view another company's payroll run by URL**
Steps: Still logged in as Company A. Paste Company B's payroll run URL
into the address bar.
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

## Suite 3 — Payroll Math Correctness

**3.1 — Set up a known salary structure**
Steps: As Company A `company_admin`/`hr`, go to Payroll → Salary
Structures. Create (or assign) a structure for one test employee with a
clean, easy-to-check basic salary (e.g. exactly `3000`), plus one earning
component (e.g. a fixed `500` allowance) and one deduction component (e.g.
a fixed `100` deduction) if the form allows adding components at this
step — otherwise note whatever components are already configured company-
wide and use those numbers instead. Set "Effective from" to the **1st of
the current month**, not today, so 3.2's math isn't prorated by a
mid-month effective date.
Expect: Structure saves successfully, employee appears assigned to it.

**3.2 — Create a payroll run and check the arithmetic**
Steps: Payroll → Runs → Create a run for the current month. Open the
generated payslip for the test employee from 3.1.
Expect: `Gross Earnings` = basic salary + earning components (e.g.
`3000 + 500 = 3500`, adjusted only if the employee didn't work the full
period). `Total Deductions` = deduction components (e.g. `100`) plus
anything for unpaid leave/loans if applicable (should be `0` if the test
employee has neither). `Net Pay` = Gross Earnings − Total Deductions
exactly (e.g. `3500 − 100 = 3400`). Any mismatch is a FAIL — quote the
exact numbers shown.

**3.3 — Recompute doesn't silently change committed numbers**
Steps: Still on the draft run from 3.2, click "Recompute" if available.
Expect: Numbers stay the same, or update consistently with the same
arithmetic check as 3.2 — not a random/inconsistent change.

**3.4 — Finalize locks the run**
Steps: Finalize the run from 3.2/3.3. Try to Recompute again afterward.
Expect: Recompute is no longer available/succeeds, or is explicitly
rejected.

## Suite 4 — Reports Accuracy

*(Do this after Suite 3, so there's known payroll data to check against.)*

**4.1 — Gross earnings total matches actual payslips**
Steps: Go to `/reports`, Payroll tab, set the date range to cover the
payroll run from Suite 3. Note the "Gross Earnings" figure. Manually add
up the `Gross Earnings` from every payslip in that run.
Expect: The report's total equals your manual sum exactly.

**4.2 — Turnover rate reflects actual offboardings**
Steps: If there's an easy way to complete an offboarding for a test
employee, do so for exactly one employee out of a known total headcount
N. Go to `/reports`, note the Turnover Rate for a window that includes
today.
Expect: The displayed rate equals `round((1 / N) * 1000) / 10` percent.
Note both numbers exactly if they don't match.

**4.3 — Present rate reflects actual attendance**
Steps: Check in/out for a small number of test employees today (or use
existing data). Go to `/reports`, Attendance tab, note "Present Rate" for
a window including today.
Expect: Matches `round((present records / total attendance records in
window) * 1000) / 10` percent based on what you can verify.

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
policy (or a draft one if it exists). Log in as any active employee,
check notifications.
Expect: A new notification about the policy appears.

---

# Part 3 — Regression Pack + Recruitment, Onboarding, Offboarding, Loans, Documents

*(Original: Script 3)*

## Suite 1 — Regression Check (fixes made after Parts 1 & 2)

**1.1 — Dashboard and Reports load without a StatCard crash**
Steps: Log in as `company_admin`. Load `/` (the dashboard), then load
`/reports` and click through its tabs (Employee, Attendance, Payroll,
Recruitment).
Expect: Both pages render fully — no "This page couldn't load / A server
error occurred" screen, no "Only plain objects can be passed to Client
Components" console error.

**1.2 — Login warns before lockout, not just at it**
Steps: Log in as `manager.compa@test.com` with a deliberately wrong
password once.
Expect: The error message mentions attempts remaining before a temporary
lockout. Repeat with wrong passwords two more times (3 total) — the
remaining-attempts count should decrease each time. Finish by logging in
with the CORRECT password.

**1.3 — Salary structure "Effective from" edit actually persists**
Steps: As `company_admin`/`hr`, go to Payroll → Salary Structures. Open
the Edit dialog for any employee with an existing structure. Change
"Effective from" to a different date without changing anything else.
Save. Reload the page and reopen the same employee's Edit dialog.
Expect: The date you set is still there.

**1.4 — Payroll errors are visible, not just a toast**
Steps: As `company_admin`/`hr`, go to Payroll → Runs. Click "New pay run"
and pick a month/year that already has a pay run. Submit.
Expect: An error message stays visible **inside the dialog**, saying a
pay run for that period already exists. The dialog does not silently
close.

**1.5 — Attendance date header matches today**
Steps: As any role, go to `/attendance`. Note the displayed date/day.
Expect: Matches today's actual real-world date exactly.

## Suite 2 — Recruitment Pipeline

**2.1 — Create a position**
Steps: As `company_admin`/`hr`, go to `/recruitment/positions`. Click "New
position". Fill in Title (e.g. "QA Test Engineer"), leave other fields at
defaults, ensure "Open (accepting candidates)" is checked. Submit.
Expect: New row appears with status badge "Open".

**2.2 — Add a candidate against it**
Steps: Go to `/recruitment/candidates`. Click "New candidate". Select the
position from 2.1, fill in Name and Email. Submit.
Expect: New candidate row appears, status "Applied".

**2.3 — Move the candidate through the pipeline to Hired**
Steps: On the candidate's row, use the status dropdown to change it step
by step: Screening → Interview → Offer → Hired.
Expect: Each transition succeeds with no error; final status shows
"Hired".

**2.4 — Hiring rate reflects the hire**
Steps: Go to `/reports`, Recruitment tab.
Expect: The hired candidate counts toward hiring rate for this position's
data, internally consistent with what you just did.

**2.5 — Employee referral round trip**
Steps: Log in as `employee`. Go to `/referrals`. Click "New referral",
pick the position from 2.1 (re-open it first if closed), fill in a
candidate name and email, click "Save & submit".
Expect: Referral appears with status "Submitted".

**2.6 — HR converts the referral**
Steps: Log in as `hr`/`company_admin`. Go to `/recruitment/referrals`.
Find the submitted referral, click the checkmark, confirm.
Expect: Toast "Referral converted to candidate"; a new candidate exists in
`/recruitment/candidates` for that person.

## Suite 3 — Onboarding Checklist

**3.1 — Find an in-progress onboarding case**
Steps: As `hr`/`company_admin`, go to `/onboarding`. If empty, invite a
brand-new employee first to generate one.
Expect: The new employee appears with a "Progress" column like "0 of 10
complete".

**3.2 — Complete the checklist**
Steps: Click into that employee's profile, open the "Onboarding" tab.
Check off each of the 10 items one at a time.
Expect: The counter updates after each click; once all 10 are checked, a
"Mark onboarding complete" button becomes enabled.

**3.3 — Finalize onboarding**
Steps: Click "Mark onboarding complete".
Expect: Toast confirms completion; the checklist is locked; status badge
shows "Completed".

## Suite 4 — Offboarding Exit Checklist

**4.1 — Create and approve a case**
Steps: As `hr`/`company_admin`, go to `/offboarding/team`. Click "New
offboarding case". Pick a test employee, Exit type "Resignation", fill in
a last working day. Create it. Click Approve on that new row.
Expect: Case status moves to "active" ("In progress").

**4.2 — Work through the exit checklist**
Steps: Click "Manage" on the active case. Check off all 4 items: "Company
assets returned", "System access revoked", "Final settlement processed",
"Exit interview completed".
Expect: Each checkbox applies without error; once all 4 are checked,
"Mark complete" becomes enabled.

**4.3 — Finalize and confirm employee status**
Steps: Click "Mark complete". Check that employee's profile.
Expect: Toast confirms completion; employee's status shows as
resigned/inactive.

**4.4 — Employee sees their own read-only checklist**
Steps: If you have login access to the offboarded employee's account, log
in and check `/offboarding`.
Expect: They see the same 4-item exit checklist as read-only — skip with
a note if unavailable.

## Suite 5 — Loans → Payroll Deduction

*(There is no employee-facing "request a loan" flow — loans are created
directly by HR/admin.)*

**5.1 — Create a loan for a test employee**
Steps: As `hr`/`company_admin`, go to Payroll → Loans. Click "New loan".
Pick an employee with an active salary structure. Type "Loan", Principal
`600`, Installments `3`, first due date = 1st of next month. Submit.
Expect: Toast "Loan created"; preview line showed "≈200.00 per month × 3
installments".

**5.2 — Installments start as Pending**
Steps: Click into the loan you just created.
Expect: 3 installments listed, each "Pending", due dates one month apart.

**5.3 — Installment deducts only at Finalize, not at draft/recompute**
Steps: Create a new payroll run for the same month as the loan's first
installment, for this same employee. Open the generated payslip.
Expect: The loan installment appears as a deduction line in the
**draft** payslip already, but the loan's own installment list should
still show "Pending", not yet "Deducted".

**5.4 — Finalize locks the installment as deducted**
Steps: Finalize that pay run. Go back to the loan's installment list.
Expect: The installment now shows "Deducted".

## Suite 6 — Document Upload & Download

**6.1 — HR uploads a document to an employee's file**
Steps: As `hr`/`company_admin`, go to an employee's profile, "Documents"
tab. Click "Upload document". Fill in a name, pick a type, choose a small
test file, set Visibility to "Visible to employee". Submit.
Expect: Toast "Document uploaded"; row appears.

**6.2 — Employee can see and download it**
Steps: Log in as that employee. Go to `/documents`.
Expect: The document appears. Click the download icon.
Expect: A signed URL opens and the file is viewable/downloadable.

**6.3 — "HR only" visibility is actually hidden from the employee**
Steps: As `hr`/`company_admin`, upload a second document, Visibility "HR
only". Log back in as the employee, check `/documents` again.
Expect: Only the first document shows — the "HR only" one must NOT
appear. High severity if it does.

**6.4 — Oversized file is rejected**
Steps: As `hr`/`company_admin`, try uploading a file larger than 10MB.
Expect: A clear error message about the file size.

---

# Part 4 — Regression Pack + Header Search + Team Attendance Hours/Status

*(Original: Script 4)*

## Suite 1 — Regression Check (fixes made after Part 3)

**1.1 — Oversized file upload is rejected cleanly, not a crash**
Steps: As `hr`/`company_admin`, go to an employee's profile → Documents
tab → "Upload document". Attach a file over 10MB.
Expect: A clear "file is over 10MB" style error — no crash screen. Repeat
on Company → Document Library's "New document" dialog.

**1.2 — Offboarding checklist is still visible after completion**
Steps: As `hr`/`company_admin`, view a "Completed" offboarding case's
history entry.
Expect: The completed case's exit checklist (4 items) is still visible,
not just a status badge with no detail.

## Suite 2 — Header Search: Expand/Collapse UX

**2.1 — Icon appears in the right place**
Steps: Log in as any role. Look at the top-right header icons.
Expect: A small search icon appears immediately before the notification
bell icon.

**2.2 — Click expands it into a text input**
Steps: Click the search icon.
Expect: It grows into a focused text input.

**2.3 — Typing shows a live results dropdown**
Steps: Type a few letters of a real test account's name (e.g. "hel").
Expect: A dropdown shows matching people with avatar, name, job
title/department.

**2.4 — Empty input shows no dropdown**
Steps: Expand the search, don't type anything.
Expect: No dropdown appears.

**2.5 — No matches shows a clear empty state**
Steps: Type "zzznomatch".
Expect: "No matches" message, not a blank dropdown or error.

**2.6 — Clicking outside collapses it back**
Steps: With the search expanded, click elsewhere on the page.
Expect: Shrinks back to the icon, typed text cleared.

**2.7 — Escape key also collapses it**
Steps: Expand, type something, press Escape.
Expect: Same as 2.6.

## Suite 3 — Header Search: Role-Based Scoping

**3.1 — company_admin / hr search the whole company**
Steps: Log in as `admin.compa@test.com`, then `hr.compa@test.com`. Search
"a".
Expect: All four Company A test accounts can be found.

**3.2 — manager sees their team, not the whole company**
Steps: Log in as `manager.compa@test.com`. Search "Alice" and "Helen" —
neither should be a direct report. Search "Eddie" and "Mona".
Expect: Alice and Helen do NOT appear. Eddie and Mona DO appear.

**3.3 — employee sees their team, not the whole company**
Steps: Log in as `employee.compa@test.com` (Eddie). Search "Alice" and
"Helen".
Expect: Neither appears. "Mona" and "Eddie" both appear.

**3.4 — super_admin searches across every company**
Steps: Log in as super_admin. Search any common test name.
Expect: Results can include people from different companies, each
showing its company name.

## Suite 4 — Header Search: Click-Through Navigation

**4.1 — company_admin / hr land on the full HR profile**
Steps: As `hr.compa@test.com`, search "Eddie" and click his result.
Expect: Navigates to his full employee profile page.

**4.2 — manager / employee land on the read-only Directory card**
Steps: As `manager.compa@test.com`, search "Eddie" and click his result.
Expect: Navigates to `/directory` with a detail dialog for Eddie open
automatically.

**4.3 — super_admin lands on the platform users list, prefilled**
Steps: As super_admin, search a person, click their result.
Expect: Navigates to `/super-admin/users` with that email prefilled.

## Suite 5 — Header Search: Live Status Dot

*(As `hr.compa@test.com` or `admin.compa@test.com` for all of these.)*

**5.1 — Checked-in employee shows a green dot**
Steps: As Eddie, check in via My Attendance if not already. As HR, search
"Eddie".
Expect: A green dot appears at the end of his name.

**5.2 — On-break employee shows an orange dot**
Steps: As Eddie, start a break. As HR, search again.
Expect: The dot is now orange.

**5.3 — Absent employee shows a red dot**
Steps: As `hr`/`company_admin`, edit a test employee's today entry, set
Status "Absent", save. Search for them.
Expect: Red dot appears.

**5.4 — On-leave employee shows a blue dot**
Steps: Approve a leave request covering today for a test employee. Search
for them.
Expect: Blue dot appears.

**5.5 — No status yet shows no dot**
Steps: Search for someone with no check-in/absent/leave status.
Expect: No dot appears.

**5.6 — Plain employee never sees a status dot**
Steps: As `employee.compa@test.com`, search their manager or a teammate.
Expect: No dot ever appears in an employee's own search results — this is
intentional, not a bug. High severity if a dot DOES appear.

## Suite 6 — Team Attendance: Hours & Live Status Columns

**6.1 — New columns are present**
Steps: As `hr`/`company_admin`, go to `/attendance/team`.
Expect: Employee, Live status, Check-in, Check-out, Worked, Today, This
week, This month, Status (plus edit icon).

**6.2 — Today's hours update live for someone still working**
Steps: Note "Today" for someone checked in with no checkout. Reload after
a couple minutes.
Expect: The value increases across reloads.

**6.3 — Live status column matches actual state**
Steps: Cross-reference against Suite 5's setups.
Expect: Badge text matches actual state.

**6.4 — A stale unclosed check-in from a PAST day doesn't inflate weekly
totals**
Steps: Find/create a backdated attendance row with a check-in but no
check-out on a day before today. Check "This week" total.
Expect: Doesn't look like continuous work from that old check-in to now.

**6.5 — Manager sees only their team here too**
Steps: As `manager.compa@test.com`, go to `/attendance/team`.
Expect: Only her direct reports (and herself); no edit icon column.

**6.6 — Weekly total roughly matches manual addition**
Steps: Manually add up daily "Worked" values for one employee this week.
Expect: The sum matches "This week".

---

# Part 5 — Regression Pack + Absent/On-Break Dashboard Cards

*(Original: Script 5)*

## Suite 1 — Regression Check (fixes made after Part 4)

**1.1 — "Today" hours no longer oscillate while someone's on break**
Steps: Get an employee onto an open break. As `hr`/`company_admin`, note
"Today" hours on `/attendance/team`. Reload 4–5 times over a minute.
Expect: The value stays exactly the same — must NOT go up and down. Only
increases once the break ends.

**1.2 — Manager sees their own row on Team Attendance**
Steps: Log in as `manager.compa@test.com`. Go to `/attendance/team`.
Expect: Mona Manager's own row appears.

## Suite 2 — Dashboard Cards Exist and Are Scoped Correctly

**2.1 — HR/Admin dashboard shows both cards**
Steps: Log in as `hr.compa@test.com`, then `admin.compa@test.com`. Look
at the "Today" section.
Expect: An "Employees absent today" card and an "On break" card, each
showing a number.

**2.2 — Manager dashboard shows both cards, team-scoped**
Steps: Log in as `manager.compa@test.com`. Look at "My Team".
Expect: Both cards appear, counting only Mona's direct reports, NOT
Mona's own status.

**2.3 — Employee dashboard does not show these cards**
Steps: Log in as `employee.compa@test.com`.
Expect: Neither card appears anywhere.

## Suite 3 — Click-Through and Filtering

**3.1 — Clicking "Employees absent today" filters the list**
Steps: Note the card's number, click it.
Expect: Navigates to `/attendance/team` with a "Showing: absent today"
chip, and only that many rows.

**3.2 — Clicking "On break" filters the list**
Steps: Note the card's number, click it.
Expect: "Showing: on break right now" chip, exactly that many rows.

**3.3 — Filter chip can be cleared**
Steps: Click "Clear" next to the chip.
Expect: Returns to the unfiltered view.

**3.4 — Filter persists across date navigation**
Steps: With a filter active, change the viewed date.
Expect: The filter chip is still showing.

**3.5 — Manager's card click-through is also scoped to their team**
Steps: As `manager.compa@test.com`, click her card.
Expect: Shows only her own team's matching people.

## Suite 4 — Absent/On-Break Definition Correctness

**4.1 — On approved leave does NOT count as absent**
Steps: Approve a leave request covering today for a test employee with no
check-in today. Check the absent count/list.
Expect: Not counted as absent.

**4.2 — Marked WFH or Business trip does NOT count as absent**
Steps: Set a test employee's today entry to "Work from home" (no
check-in). Check the absent count.
Expect: Not counted.

**4.3 — Someone simply not scheduled today doesn't count as absent**
Steps: Check a not-scheduled-today employee (or note as a limitation if
no shifts configured).
Expect: Not counted.

**4.4 — On-break requires an actually-open break**
Steps: Start then end a break. Check "On break" count immediately after.
Expect: No longer counted once the break has an end time.

---

# Part 6 — Projects/Tasks, Goals/Reviews, Helpdesk, Skills/Training, Company Settings

*(Original: Script 6)*

## Suite 1 — Projects & Tasks

**1.1 — Create a project**
Steps: Log in as `employee.compa@test.com`. Go to `/projects`, "New
project", fill in a Name, submit.
Expect: New project appears; Eddie is owner by default (no Owner field
shown to him).

**1.2 — Non-admin/hr can't reassign project ownership**
Steps: Open a fresh "New project" dialog as Eddie.
Expect: No Owner field shown. If testing as company_admin/hr, confirm it
IS visible there.

**1.3 — Create a task assigned to self**
Steps: As Eddie, `/tasks`, "New task", pick the project from 1.1, submit.
Expect: New task appears in My Tasks, linked to that project.

**1.4 — Task shows up on the project detail page**
Steps: Open the project from 1.1.
Expect: The task appears in its read-only Tasks table.

**1.5 — Manager assigns a task to a direct report**
Steps: As `manager.compa@test.com`, `/tasks/team`, "New task", assign to
Eddie, submit.
Expect: Appears in Team Tasks and in Eddie's own `/tasks`.

**1.6 — Change task status inline**
Steps: As Eddie, move a task To do → In progress → Done via dropdown.
Expect: Each change applies immediately, no error.

## Suite 2 — Goals & Performance Reviews

**2.1 — Employee sets their own goal**
Steps: As Eddie, `/goals`, "New goal", Target "10", submit.
Expect: New goal appears at 0% progress.

**2.2 — Employee updates their own goal progress**
Steps: Set progress to 50%, status "In Progress", confirm.
Expect: Saves; progress reflects 50%.

**2.3 — Manager assigns a goal to a report**
Steps: As Mona, `/goals/team`, "New goal", pick Eddie, submit.
Expect: Appears in Team Goals for Eddie.

**2.4 — Employee can edit a goal assigned by their manager**
Steps: As Eddie, check `/goals` for the goal from 2.3, update progress.
Expect: Works normally, no permissions error.

**2.5 — Manager creates a draft performance review**
Steps: As Mona, `/reviews/team`, "New review", pick Eddie, fill ratings
and a comment, submit "Create draft".
Expect: Status "Draft" — not yet visible to Eddie (confirm via
`/reviews`).

**2.6 — Submitting the review makes it visible to the employee**
Steps: As Mona, "Submit" on that draft.
Expect: Status "Submitted"; now visible to Eddie.

**2.7 — Employee adds their own comment to a submitted review**
Steps: As Eddie, type into "Your comments", Save.
Expect: Saves; ratings/manager comments stay read-only to him.

## Suite 3 — Helpdesk

**3.1 — Submit a ticket**
Steps: As Eddie, `/helpdesk`, "New ticket", Category "IT", Title +
description, submit "Open ticket".
Expect: Redirects to detail page; status "Open".

**3.2 — HR sees and can respond to the ticket**
Steps: As `hr.compa@test.com`, `/helpdesk/review`, open it, assign to
self, status "In Progress", reply.
Expect: Updates apply; reply appears in thread.

**3.3 — Employee sees the reply and can respond**
Steps: As Eddie, open the ticket.
Expect: HR's reply visible; Eddie can reply.

**3.4 — Employee closes their own ticket**
Steps: As Eddie, "Close ticket".
Expect: Status "Closed"; replying blocked/disabled.

**3.5 — Reopening works**
Steps: As Eddie, "Reopen".
Expect: Status returns to open; replying works again.

## Suite 4 — Skills, Certifications & Training

**4.1 — Admin adds a skill to the company catalog**
Steps: As `company_admin`/`hr`, `/company/skills-certifications` → Skills
catalog, "New skill", submit.
Expect: New skill appears.

**4.2 — Employee adds that skill to their own profile**
Steps: As Eddie, `/skills-certifications` → Skills, "Add skill", pick the
skill, Proficiency "Intermediate", submit.
Expect: Appears on Eddie's profile.

**4.3 — Employee adds a certification**
Steps: Certifications tab, "New certification", fill Name + Issuing
organization, submit.
Expect: New certification appears.

**4.4 — Admin creates a training course**
Steps: `/company/training` → Courses, "New course", fill fields, submit.
Expect: New course appears.

**4.5 — Employee enrolls and completes training**
Steps: As Eddie, `/training`, "Enroll", then "Mark complete" with a date.
Expect: Enrollment then completion shown with that date.

**4.6 — Admin can enroll someone directly**
Steps: `/company/training` → Training records, pick course + employee,
"Enroll".
Expect: New enrollment record without self-enrollment.

## Suite 5 — Company Settings CRUD Smoke Test

For each row, log in as `company_admin`/`hr`, go to the route, create with
minimum fields, confirm it appears. Then as `employee.compa@test.com`,
visit the same route and confirm the create button is absent (read-only)
for all except Policies, which should redirect entirely.

| Page | Route | Create button |
|---|---|---|
| Branches | `/company/branches` | "New branch" |
| Departments | `/company/departments` | "New department" |
| Shifts | `/company/shifts` | "New shift" |
| Leave Types | `/company/leave-types` | "New leave type" |
| Holidays | `/company/holidays` | "New holiday" |
| Policies | `/company/policies` | "New policy" |
| Announcements | `/company/announcements` | "New announcement" |

**5.1–5.7** — one PASS/FAIL per row for the admin-side create.
**5.8** — PASS/FAIL confirming employees get read-only (no create button)
on Branches/Departments/Shifts/Leave Types/Holidays/Announcements.
**5.9** — PASS/FAIL confirming `/company/policies` redirects a plain
employee away entirely.

---

# Part 7 — Expenses, Benefits, Time Entries, Assets/Property, Super-Admin, Notifications/Audit/Permissions

*(Original: Script 7 — this run was cut short mid-Suite-4 by an
unrelated dev-server hang; Part 8 below redoes Suites 4–6 as its own
retry, so treat those two sections as duplicates of each other by
design.)*

## Suite 1 — Expenses

**1.1 — Submit an expense claim**
Steps: As `employee.compa@test.com`, `/expenses`, "New expense", pick a
Category, Amount, Date, Description, attach a small receipt. Submit.
Expect: New row, status "Submitted".

**1.2 — Manager approves it**
Steps: As `manager.compa@test.com`, `/expenses/team`, approve with a note.
Expect: Status "Approved".

**1.3 — Only admin/HR can mark it paid, not a manager**
Steps: As the manager, look for "mark as paid" — should be absent. As HR,
confirm it IS available and use it.
Expect: Manager has none; HR's action marks it paid.

**1.4 — Draft can be withdrawn/edited, submitted can be withdrawn back**
Steps: As the employee, create a second expense, "Save as draft", edit/
delete it, then submit and withdraw it back to draft.
Expect: Each transition works with a toast, no errors.

## Suite 2 — Benefits

**2.1 — Enroll in a plan**
Steps: As the employee, `/benefits`, "Enroll" on a plan, pick coverage,
confirm.
Expect: "Change coverage"/"Waive" now appear instead of "Enroll".

**2.2 — New claim is blocked without an enrollment, works with one**
Steps: "New claim" under My Claims, pick the plan, amount + date, submit.
Expect: New claim, status "Submitted".

**2.3 — HR approves the claim (manager should NOT have this page)**
Steps: As manager, navigate directly to `/benefits/review`.
Expect: Redirected away. As HR, approve the claim with a note.
Expect: Status "Approved".

**2.4 — Waive and resume a plan**
Steps: As employee, "Waive" then "Resume".
Expect: Both succeed.

## Suite 3 — Time Entries

*(Separate from Attendance check-in/check-out.)*

**3.1 — Log and submit a time entry**
Steps: As employee, `/time-entries`, "New time entry", Date, Hours 4.5,
Description, "Save & submit".
Expect: New row, "Submitted", hours as entered.

**3.2 — Manager cannot review time entries (HR/admin only)**
Steps: As manager, navigate to `/time-entries/review`.
Expect: Redirected. As HR, reject the entry with a note.
Expect: Status "Rejected".

**3.3 — Rejected entry can be edited and resubmitted**
Steps: As employee, find the rejected entry.
Expect: A way back to editable/draft, then resubmit.

## Suite 4 — Company Assets & Property

*(Two distinct features — Assets assigned to individuals; Property is
general inventory, never assigned to a person.)*

**4.1 — Create and assign an asset**
Steps: As `hr`/`company_admin`, `/company/assets`, "New asset", create,
"Assign" to an employee.
Expect: Status "Assigned"; dropdown disabled while assigned.

**4.2 — Return the asset**
Steps: "Return", optional condition note, confirm.
Expect: Status "Available"; dropdown editable again.

**4.3 — Create a property item (no employee assignment)**
Steps: `/company/property`, "New item", Name/Category/Quantity, submit.
Expect: New item appears; no "assign to employee" action exists.

**4.4 — Edit and delete a property item**
Steps: "⋯" → Edit → change Quantity → save. Then delete.
Expect: Both succeed.

## Suite 5 — Super-Admin: Companies & Inquiries

*(Skip with a note if you don't yet have super_admin credentials this
early in the run.)*

**5.1 — Create a company**
Steps: `/super-admin/companies`, "New company", enter a name (Slug
auto-fills), submit.
Expect: New company appears, "Active".

**5.2 — Deactivate and reactivate a company**
Steps: "Deactivate" then "Activate" on that company.
Expect: Both toggles work.

**5.3 — Edit a company's profile from the detail page**
Steps: Click the company, change a field, "Save changes".
Expect: Saves successfully.

**5.4 — Contact inquiries**
Steps: `/super-admin/inquiries` — if empty, submit via public `/contact`
first. "Mark reviewed" then "Mark new".
Expect: Status toggles correctly.

## Suite 6 — Notifications Center, Audit Logs, Roles & Permissions

**6.1 — Notification preferences**
Steps: `/notifications` → "Preferences", toggle off a category, save.
Expect: Saves without error.

**6.2 — Mark all read**
Steps: With unread notifications present, "Mark all read".
Expect: All show read; button disappears/disables.

**6.3 — Clicking a notification navigates to its link**
Steps: Click a notification with a link.
Expect: Navigates correctly, marks it read.

**6.4 — Audit log filters**
Steps: `/company/audit-logs` — search, Type select, Action select, time
window.
Expect: Each filter narrows correctly; row click opens a detail dialog
with a JSON diff.

**6.5 — Roles & Permissions is genuinely read-only**
Steps: `/company/roles-permissions` — try the search box; look for any
edit control.
Expect: None exist besides client-side search/filter.

---

# Part 8 — Regression + Finishing Part 7's Interrupted Suites

*(Original: Script 8)*

## Suite 1 — Regression Check (fix made after Part 7)

**1.1 — Rejected expense can be withdrawn and resubmitted**
Steps: Submit an expense as employee, reject as manager, withdraw as
employee, edit, resubmit.
Expect: Whole cycle works with no errors; re-approvable normally.

**1.2 — Rejected time entry can be withdrawn and resubmitted**
Steps: Same pattern — submit, HR rejects, employee withdraws.
Expect: Moves back to Draft, editable, resubmittable.

**1.3 — Rejected benefit claim can be withdrawn and resubmitted**
Steps: Same pattern for a benefit claim.
Expect: Moves back to Draft, editable, resubmittable.

## Suite 2 — Company Assets & Property (retry of Part 7 Suite 4)

**2.1 — Create and assign an asset**
Steps: As `hr`/`company_admin`, `/company/assets`, "New asset", "Assign".
Expect: Status "Assigned"; dropdown disabled.

**2.2 — Return the asset**
Steps: "Return", confirm.
Expect: Status "Available" again.

**2.3 — Create a property item (no employee assignment)**
Steps: `/company/property`, "New item".
Expect: Appears; no assign-to-employee action exists.

**2.4 — Edit and delete a property item**
Steps: Edit Quantity, save, then delete.
Expect: Both succeed.

## Suite 3 — Super-Admin: Companies & Inquiries (retry of Part 7 Suite 5)

**3.1 — Create a company**
Steps: `/super-admin/companies`, "New company".
Expect: New company appears, "Active".

**3.2 — Deactivate and reactivate a company**
Steps: Toggle both ways.
Expect: Both work.

**3.3 — Edit a company's profile from the detail page**
Steps: Change a field, "Save changes".
Expect: Saves successfully.

**3.4 — Contact inquiries**
Steps: Submit via `/contact`, then "Mark reviewed"/"Mark new".
Expect: Status toggles correctly.

## Suite 4 — Notifications Center, Audit Logs, Roles & Permissions (retry of Part 7 Suite 6)

**4.1 — Notification preferences**
Steps: Toggle off a category, save.
Expect: Saves without error.

**4.2 — Mark all read**
Steps: "Mark all read".
Expect: All read; button disappears/disables.

**4.3 — Clicking a notification navigates to its link**
Steps: Click a linked notification.
Expect: Navigates correctly, marks read.

**4.4 — Audit log filters**
Steps: Search / Type / Action / time-window filters.
Expect: Each narrows correctly; row detail shows a JSON diff.

**4.5 — Roles & Permissions is genuinely read-only**
Steps: Try the search box; look for edit controls.
Expect: None exist.

*(If the dev server becomes unresponsive again during this run, note the
exact time, what triggered it, and recovery time.)*

---

# Part 9 — Long-Pending Regression Checks + Super-Admin, Finally Unblocked

*(Original: Script 9 — this is also where real `super_admin` credentials
first become available; earlier Parts that needed to skip a super_admin
case can be revisited now if convenient.)*

## Suite 1 — Login Lockout Attempts-Remaining Warning

**1.1 — First wrong attempt shows a specific remaining-attempts warning**
Steps: `/login`, `manager.compa@test.com` with a wrong password.
Expect: Mentions attempts remaining, not a generic message.

**1.2 — Warning count decreases each attempt**
Steps: Two more wrong attempts (3 total).
Expect: Each shows a lower remaining count.

**1.3 — Final warning before lockout is distinct**
Steps: 4th wrong password.
Expect: Message changes to a distinct "last attempt" wording.

**1.4 — Lockout actually triggers on the next attempt**
Steps: 5th wrong password, then try the CORRECT password.
Expect: Locked out with a retry time; correct password still rejected.

## Suite 2 — Withdraw-from-Rejected (regression, first real UI check)

**2.1 — Rejected expense withdraws for real this time**
Steps: Submit, reject (manager), withdraw (employee), reload.
Expect: Genuinely "Draft" after reload. Edit and resubmit to confirm.

**2.2 — Rejected time entry withdraws for real**
Steps: Same pattern via HR rejection.
Expect: Genuinely "Draft" after reload.

**2.3 — Rejected benefit claim withdraws for real**
Steps: Same pattern.
Expect: Genuinely "Draft" after reload.

## Suite 3 — Super-Admin: Companies & Inquiries

**3.1 — Log in as super_admin**
Steps: Log in with super_admin credentials.
Expect: Lands on a distinct platform-wide dashboard.

**3.2 — Header search works platform-wide for super_admin**
Steps: Search "Eddie".
Expect: Result shows his company name for context.

**3.3 — Create a company**
Steps: `/super-admin/companies`, "New company".
Expect: New company, "Active".

**3.4 — Deactivate and reactivate a company**
Steps: Toggle both ways.
Expect: Both work.

**3.5 — Edit a company's profile from the detail page**
Steps: Change a field, save.
Expect: Saves successfully.

**3.6 — Contact inquiries**
Steps: Submit via `/contact`, toggle reviewed/new.
Expect: Status toggles correctly.

**3.7 — Clean up the test company**
Steps: Deactivate the company from 3.3.
Expect: No error.

---

# Part 10 — Regression: Super-Admin Companies + New Feature: Payroll Cutoff Day

*(Original: Script 10 — remember the Critical Stateful Actions note at
the top: Suite 4 below MUST run to revert Company A back to Calendar
month before continuing to Part 11.)*

## Suite 1 — Regression Check (fix made after Part 9)

**1.1 — Deactivate and reactivate a company**
Steps: As super_admin, deactivate any company (or a fresh throwaway one),
reload.
Expect: No error; status genuinely "Inactive" after reload, not silently
reverted. "Activate" flips it back correctly.

**1.2 — Edit and save a company's profile**
Steps: Change a field (e.g. Contact Email), "Save changes", reload.
Expect: No "record has no field company_id" style error; value persists.

## Suite 2 — Payroll Settings Page

**2.1 — Find the new settings page**
Steps: `/company/settings` → Payroll section.
Expect: "Payroll Settings" links to `/company/payroll-settings`.

**2.2 — Default state is Calendar month**
Steps: Open the page.
Expect: "Pay period" defaults to "Calendar month", preview shows the
current calendar month.

**2.3 — Switching to a custom cutoff shows a live preview**
Steps: Switch to "Custom cutoff day", enter `7`.
Expect: Preview updates immediately to a range like "Aug 8 – Sep 7,
2026".

**2.4 — Save persists across reload**
Steps: "Save changes", reload.
Expect: "Custom cutoff day" with `7` still selected.

**2.5 — Out-of-range cutoff day is rejected client-side**
Steps: Try `0` or over `31`.
Expect: Input clamps back to 1–31.

## Suite 3 — Creating a Pay Run With a Custom Cutoff

*(Continue with cutoff day 7 from Suite 2.)*

**3.1 — New Pay Run dialog shows the resolved period**
Steps: `/payroll/runs`, "New pay run", pick current month/year.
Expect: A line shows the resolved period matching the settings preview.

**3.2 — Changing the month updates the preview**
Steps: Change month.
Expect: Preview updates accordingly.

**3.3 — Creating the run stores the real cutoff-based dates**
Steps: Submit.
Expect: New run's period label shows the real date range, not just a
month name.

**3.4 — Detail page shows the same real range**
Steps: Open the run.
Expect: Same date-range label.

**3.5 — Payroll math still works correctly for the custom period**
Steps: Open a payslip.
Expect: Net = gross − deductions, internally consistent.

## Suite 4 — Reverting and Confirming No Retroactive Changes (mandatory)

**4.1 — Existing calendar-month runs keep their old label**
Steps: Look at a pre-Suite-2 pay run.
Expect: Still a plain "Month Year" label.

**4.2 — Revert Company A back to Calendar month**
Steps: `/company/payroll-settings`, switch back, save.
Expect: Saves; preview reverts to a full-month range.

**4.3 — New runs after reverting go back to calendar-month bounds**
Steps: Create a new run for a month without one yet.
Expect: No period-preview line; spans 1st–last day.

---

# Part 11 — Input Robustness, Double-Submit, Mobile Layout

*(Original: Script 11)*

## Suite 1 — Script/HTML Injection in Free-Text Fields

For each field, enter exactly this string (adapt minimally for the
field's own validation):
```
<script>alert('xss')</script><img src=x onerror=alert('xss')>
```

**1.1** — Expense description (`/expenses` → New expense → Description)
**1.2** — Company announcement body (`/company/announcements` → New
announcement → Body)
**1.3** — Company policy body (`/company/policies` → New policy → Body)
**1.4** — A helpdesk ticket message (`/helpdesk` → New ticket)
**1.5** — Employee profile "Notes" or similar field, if editable on
`/employees/[id]`

Expect (all): No JavaScript alert ever fires, on submission or on any
later display. Literal `<script>` text visible as plain text, or
stripped — either fine. An actual executed alert, or broken/blank page
from the injected markup, is a FAIL.

## Suite 2 — Search Boxes With Unusual Input

For each, try: a single `%`, a single `'`, and a 200-char repeated
string.

**2.1** — Header search
**2.2** — Employee Directory search (`/employees`)
**2.3** — Company Directory search (`/directory`)
**2.4** — Audit Log search (`/company/audit-logs`)

Expect (all): No error page, no blank crash, no raw database error
displayed — a normal empty state or broader/narrower matches at most.

## Suite 3 — Boundary and Invalid Numeric Input

**3.1 — Negative expense amount**
Steps: `-50` as Amount.
Expect: Rejected by validation.

**3.2 — Zero-value loan**
Steps: `0` as Principal.
Expect: Rejected.

**3.3 — Absurdly large number**
Steps: `99999999999999` as expense Amount.
Expect: Accepted and displayed correctly, or cleanly rejected — not a
raw error or broken page.

**3.4 — Negative leave days / time entry hours**
Steps: `-4` Hours.
Expect: Rejected.

**3.5 — Time entry hours over 24**
Steps: `30` Hours.
Expect: Rejected.

## Suite 4 — Double-Submit / Rapid Click Protection

**4.1 — Rapid-click "Create" on a new expense**
Steps: Fill valid expense, click Submit repeatedly fast.
Expect: Only ONE claim created.

**4.2 — Rapid-click "Approve" on the same request**
Steps: Click Approve twice fast.
Expect: No error, no duplicate, single consistent "Approved" state.

**4.3 — Rapid-click "New pay run" creation**
Steps: Click "Run payroll" twice fast for the same period.
Expect: Only one pay run created — duplicate-period validation catches
the second click.

## Suite 5 — Mobile / Narrow Viewport Layout

*(Resize to ~375px width for all of these.)*

**5.1 — Dashboard is usable at phone width**
Steps: Load dashboard at 375px.
Expect: No horizontal page scrollbar; cards stack; sidebar reachable via
hamburger or similar.

**5.2 — A data table scrolls internally, not the whole page**
Steps: Load `/attendance/team` or `/company/audit-logs` at 375px.
Expect: Table scrolls within its own container; page body doesn't scroll
sideways.

**5.3 — Header search still works at phone width**
Steps: Expand search, type a name.
Expect: Usable, not cut off or overlapping.

**5.4 — A form dialog is usable at phone width**
Steps: Open any "New X" dialog.
Expect: Fits within screen width; submit button reachable.

---

# Part 12 — Regression: Money Validation + Approval Chains, Benefits/Salary Components Admin, Payslips, Employee Requests

*(Original: Script 12)*

## Suite 1 — Regression Check (money validation fix from Part 11)

**1.1 — Oversized expense amount is now rejected cleanly**
Steps: `99999999999999` Amount on a new expense.
Expect: A clear "Amount can't exceed 99,999,999.99" message, not a raw
database error.

**1.2 — A large but legitimate amount still works**
Steps: `50000` Amount.
Expect: Succeeds normally.

**1.3 — Same check on a loan principal**
Steps: `9999999999999` Principal.
Expect: Clean validation rejection.

## Suite 2 — Approval Chains

**2.1 — Find the settings page**
Steps: `/company/approval-chains`.
Expect: List of 7 request types; only Leave and Expenses have an editable
dropdown, the rest show "Fixed".

**2.2 — Change Leave's approval chain to two steps**
Steps: Set Leave to "Manager, then Admin/HR".
Expect: Applies immediately, toast confirms.

**2.3 — Manager's approval on a non-final step doesn't finalize it**
Steps: Eddie submits leave; Mona approves it.
Expect: Still "Pending", not "Approved".

**2.4 — Admin/HR's approval on the final step does finalize it**
Steps: HR approves the same request.
Expect: Now "Approved".

**2.5 — Admin/HR can always finalize immediately, skipping steps**
Steps: Eddie submits a second leave request; HR approves directly.
Expect: Approves immediately.

**2.6 — Revert the chain back**
Steps: Set Leave back to "Manager only".
Expect: Applies cleanly.

## Suite 3 — Company Benefits Plan Management (Admin Side)

**3.1 — Create a new plan**
Steps: `/company/benefits` → Plans, "New plan", fill fields, submit.
Expect: New plan, "Active".

**3.2 — Edit the plan**
Steps: Edit, change Employee cost, save.
Expect: Toast confirms; new cost reflected.

**3.3 — Delete a plan with NO enrollment history**
Steps: Delete via "⋮" menu.
Expect: Genuinely gone (hard deleted).

**3.4 — Delete a plan WITH enrollment history falls back to deactivation**
Steps: Create a plan, enroll an employee, try to delete it.
Expect: Same success toast, but status becomes "Inactive" instead of
disappearing.

## Suite 4 — Salary Components Admin CRUD

**4.1 — Create a new component**
Steps: `/company/salary-components`, "New component", submit.
Expect: New component appears.

**4.2 — Edit it**
Steps: Change Calculation type, save.
Expect: Change reflected.

**4.3 — Delete an unused component works**
Steps: Delete via "⋮".
Expect: Genuinely removed.

**4.4 — Delete a component that's IN USE fails with a clear error**
Steps: Add a new component to an employee's structure, try to delete it.
Expect: Clear error explaining it's in use — no silent fallback to
deactivation.

**4.5 — Deactivating doesn't break the existing structure/payroll**
Steps: Uncheck Active on that in-use component, save.
Expect: Existing structure still shows it; not offered for new
structures; still calculates correctly.

## Suite 5 — My Payslips

**5.1 — Payslip list shows up for an employee with pay history**
Steps: `/payslips` as an employee with pay history.
Expect: Table with Period, Gross, Deductions, Net pay, Status — even a
Draft run's payslip appears.

**5.2 — Payslip detail breakdown**
Steps: Click the detail icon.
Expect: Basic salary, line items (deductions labeled "(deduction)"), Net
pay total, "Paid / working days" line.

**5.3 — Empty state for an employee with no pay history**
Steps: Check a fresh employee's `/payslips`.
Expect: "No payslips yet" empty state.

## Suite 6 — Generic Employee Requests

*(Distinct from Leave/Expense/Benefit/Time Entry.)*

**6.1 — Submit a request as a draft, then submit it**
Steps: `/requests`, "New request", Type "Equipment Request", "Save as
draft", then submit.
Expect: "Draft" → "Submitted".

**6.2 — HR reviews and approves it**
Steps: `/requests/review`, open detail, approve with a note.
Expect: Toast "Request approved"; status updates.

**6.3 — Submit and reject a second request**
Steps: Submit another; HR rejects with a note.
Expect: "Rejected", review notes visible.

**6.4 — Withdraw a submitted (not yet reviewed) request**
Steps: Submit a third; withdraw before review.
Expect: "Draft" again, editable.

---

# Part 13 — Regression: Payslips + Salary Components — New: Calendar, My Profile, Consolidated Approvals

*(Original: Script 13)*

## Suite 1 — Regression Check (fixes made after Part 12)

**1.1 — My Payslips shows Period and Status correctly**
Steps: `/payslips` as employee.
Expect: Every row shows an actual Period and Status — not blank "—"
cells.

**1.2 — Deactivated salary component still shows on an employee who has it**
Steps: Open the salary structure editor for an employee with an inactive
component assigned.
Expect: Still visible, labeled as inactive-but-kept.

## Suite 2 — Calendar

**2.1 — View the calendar and navigate months**
Steps: `/calendar`, click prev/next arrows.
Expect: Month/year updates correctly; "Today" link returns to current
month.

**2.2 — Click a day to see its entries**
Steps: Click a day cell.
Expect: A dialog titled with the full date, listing entries or "nothing
on the calendar".

**2.3 — Admin/HR creates a company event**
Steps: "New event", Title, today's date, company-wide, submit.
Expect: New event appears on that day.

**2.4 — Non-admin/hr cannot create or edit events**
Steps: As manager/employee, view `/calendar`.
Expect: No "New event" button, no edit/delete menu.

**2.5 — Edit and delete the event**
Steps: Edit title, save, then delete.
Expect: Both succeed; event disappears after deletion.

## Suite 3 — My Profile (General, Not Security)

**3.1 — Edit personal info fields**
Steps: `/profile`, change Phone/Address/City/Emergency contact, save.
Expect: Toast confirms; persists after reload.

**3.2 — Change photo**
Steps: "Change photo", pick a small image.
Expect: "Uploading..." then toast; new avatar visible.

**3.3 — First-time date of birth saves immediately**
Steps: Set a blank date of birth, save.
Expect: Saves immediately, no approval-pending state.

**3.4 — Changing an already-set date of birth requires HR approval**
Steps: Change it again, save.
Expect: "Saved. Your date of birth change is pending HR approval." — not
applied immediately; field disabled with a "Withdraw" button.

**3.5 — Withdrawing the pending date-of-birth change**
Steps: Click "Withdraw".
Expect: Editable again, original value shown.

**3.6 — Approving it through HR actually changes it**
Steps: Repeat 3.4, HR approves via `/approvals` or wherever profile
changes review, check `/profile` as employee.
Expect: New value reflected, no longer pending.

## Suite 4 — Consolidated Approvals Inbox (Real Actions, Not Just Search)

**4.1 — All 7 request types can appear here**
Steps: `/approvals` as HR — submit test items if empty.
Expect: Type badges for at least 2–3 different types visible.

**4.2 — Approving from this inbox is a real action**
Steps: Approve a pending item with a note.
Expect: Toast "Approved"; item disappears here AND shows approved on its
own module page.

**4.3 — Rejecting from this inbox is also real**
Steps: Reject another item with a note.
Expect: Same real-action confirmation on its own page.

**4.4 — Manager only sees their own team's items here**
Steps: As `manager.compa@test.com`, `/approvals`.
Expect: Only items where Mona is current approver.

**4.5 — Empty state text is accurate**
Steps: Clear all visible pending items, recheck.
Expect: "Nothing awaiting your approval" mentioning all 7 request types.

---

# Part 14 — Module 41: Authentication & Security Hardening

*(Original: Script 14. Environment constraint: no email inbox access —
Suites 1, 2, 5 are scoped to what's verifiable from the UI alone. Suite 3
needs TOTP code computation — skip it with a note if you have no code
execution alongside the browser.)*

## Suite 1 — Password Policy on Signup

**1.1 — Too-short password is rejected**
Steps: `/signup`, fill Company/name/email, password `short1` (6 chars).
Expect: Client-side validation error (10-char minimum).

**1.2 — Letters-only password is rejected**
Steps: `abcdefghij` (10 letters, no digit).
Expect: Error about needing at least one number.

**1.3 — Digits-only password is rejected**
Steps: `1234567890` (10 digits, no letter).
Expect: Error about needing at least one letter.

**1.4 — Compliant password succeeds and does NOT auto-login**
Steps: `Qa2026Secure!` or similar, submit.
Expect: Lands on `/signup/check-email`, NOT the app dashboard.

## Suite 2 — Check-Email Page & Unconfirmed Login

**2.1 — Resend button works and has a cooldown**
Steps: Click "Resend" on `/signup/check-email`.
Expect: Toast confirms; button disabled ~30 seconds.

**2.2 — Logging in before confirming shows a distinct message**
Steps: Try logging in with the Suite 1.4 account (unconfirmed), once
only.
Expect: A message specifically about confirming email first, not the
generic invalid-credentials error.

## Suite 3 — Two-Factor Authentication (on `employee.compa@test.com`)

*(Must complete through 3.8 — this account is shared by every other
part.)*

**3.1 — Enroll TOTP 2FA**
Steps: `/profile/security`, "Enable 2FA".
Expect: QR code + plain-text secret + 6-digit code input appear.

**3.2 — Wrong code is rejected**
Steps: Enter `000000`, confirm.
Expect: "Invalid code" error; not enabled yet.

**3.3 — Correct code completes enrollment**
Steps: Compute the real TOTP code, submit (skip Suite 3 entirely with a
note if you can't compute one).
Expect: Toast confirms enabled; page shows enabled state.

**3.4 — Logging out and back in now requires the code**
Steps: Sign out, sign back in with the correct password.
Expect: Prompted for a 6-digit code.

**3.5 — Skipping the code by navigating directly is blocked**
Steps: At the code prompt, try navigating to `/employees` or `/`.
Expect: Redirected back to the MFA challenge.

**3.6 — A wrong code at login is rejected without locking you out immediately**
Steps: Enter a wrong code once.
Expect: "Invalid code", prompt remains.

**3.7 — Correct code logs you in**
Steps: Compute and submit the real current code.
Expect: Signed in normally.

**3.8 — Login history reflects everything above, then disable 2FA (required)**
Steps: `/profile/security`, check login history, then "Disable 2FA" with
the password.
Expect: History shows failed + successful rows with device/timestamp.
After disabling, "not enabled" state shows again. **Do not skip.**

**3.9 — Confirm 2FA is actually gone**
Steps: Sign out, sign back in with just the password.
Expect: Lands straight in the app, no code prompt. High severity if a
prompt still appears.

## Suite 4 — Sign Out of Other Sessions

**4.1 — Two sessions, one sign-out**
Steps: Two separate browser contexts logged in as the employee. In
session A, "Sign out other sessions".
Expect: Success toast; session A stays logged in.

**4.2 — Session B is actually invalidated**
Steps: In session B, navigate anywhere.
Expect: Signed out / redirected to `/login`.

## Suite 5 — Forgot Password / Reset Password

**5.1 — Forgot-password shows the same generic message regardless of
whether the email exists**
Steps: Submit `/forgot-password` with a real email, then a made-up one.
Expect: Identical generic message both times.

**5.2 — Reset-password page doesn't crash without a valid reset session**
Steps: Navigate directly to `/reset-password` while signed out, submit a
new password.
Expect: A clear, friendly error — not a blank crash.

## Suite 6 — Regression: Accounts Without 2FA Are Unaffected

**6.1 — Normal login still works for everyone else**
Steps: Log in as admin/hr/manager, password only.
Expect: All three log in normally, no MFA prompt.

**6.2 — Existing login-lockout warning still works**
Steps: One wrong password for manager.
Expect: Error mentions attempts remaining.

---

# Part 15 — Deep Dive: Recruitment, Referrals, Onboarding

*(Original: Script 15. Watch for stale UI on every step — a toast saying
success while the on-screen list/field keeps showing the old value until
reload — and call it out explicitly if you see it anywhere in Suites
1–4, even where it's not what a case's "Expect" line asked about.)*

## Suite 1 — Recruitment Positions

**1.1 — Create a position with full details**
Steps: `/recruitment/positions`, "New position", full details including
Min/Max salary `50000`/`70000`, "Open" checked. Submit.
Expect: New position appears without a reload.

**1.2 — Max salary below min salary is rejected**
Steps: Min `80000`, Max `60000`.
Expect: Validation error; no new row.

**1.3 — Closing a position**
Steps: Uncheck "Open", save. Check whether it's still selectable when
adding a new candidate.
Expect: Shows as closed; report whether still selectable either way.

## Suite 2 — Candidate Pipeline

**2.1 — Add two candidates against the position from 1.1**
Steps: Add "QA Candidate One" and "QA Candidate Two".
Expect: Both "Applied".

**2.2 — Move one candidate to Hired**
Steps: Applied → Screening → Interview → Second Interview → Offer →
Hired, one step at a time.
Expect: Each updates immediately; no unexpected backward skip.

**2.3 — Reject the other candidate**
Steps: Move "QA Candidate Two" to "Rejected".
Expect: Updates immediately; not deleted.

**2.4 — Reports reflect both outcomes**
Steps: `/reports`, Recruitment tab.
Expect: Numbers moved in the right direction.

## Suite 3 — Employee Referrals (Full Lifecycle)

**3.1 — Save a referral as a draft (not submitted)**
Steps: As Eddie, `/referrals`, "New referral", "Save as draft".
Expect: "Draft" — not sent to HR.

**3.2 — Edit the draft, then submit it**
Steps: Edit name, "Save & submit".
Expect: "Submitted"; edited name shown.

**3.3 — A submitted referral can no longer be freely edited**
Steps: Try to reopen/edit it.
Expect: No general edit form — at most a "Withdraw" action.

**3.4 — Withdraw and delete**
Steps: "Withdraw" back to draft, confirm edits intact, then delete.
Expect: Both succeed; delete has a confirmation prompt.

**3.5 — HR declines a referral**
Steps: Submit "QA Decline Test"; HR declines with a note.
Expect: "Declined" on HR side; employee sees "Declined" with no further
actions — this is by design.

**3.6 — HR converts a referral to a candidate**
Steps: Submit "QA Convert Test"; HR converts it.
Expect: New candidate appears with Source "Employee Referral"; referral
shows "Converted".

## Suite 4 — Onboarding Checklist

**4.1 — Find or create an in-progress onboarding case**
Steps: `/onboarding` — invite a new employee if empty.
Expect: New hire appears with a progress indicator.

**4.2 — Check off items one at a time**
Steps: Check items with a pause between each. Check `/onboarding` list
page without reloading.
Expect: Each checkbox sticks; note whether the list page is stale or
live without a reload.

**4.3 — Mark onboarding complete**
Steps: "Mark onboarding complete". Check `/onboarding` without reloading.
Expect: Confirmation shown; note whether the list updates immediately or
only after reload.

---

# Part 16 — Platform Users, Reports, Company Property, Document Library

*(Original: Script 16)*

## Suite 1 — Super-Admin: Platform Users Directory

**1.1 — All users across all companies are visible**
Steps: As super_admin, `/super-admin/users`.
Expect: Users from more than one company in the same table, each with
name/email/role/company/status/joined date.

**1.2 — Search filters correctly**
Steps: Type "compa".
Expect: Table narrows without a reload.

**1.3 — Clicking a user's company navigates correctly**
Steps: Click a company name.
Expect: Navigates to that company's detail page.

**1.4 — Non-super-admins can't reach this page**
Steps: As `admin.compa@test.com`, navigate to `/super-admin/users`.
Expect: Redirected away.

## Suite 2 — Reports & Analytics (Employee, Attendance, Leave, Payroll tabs)

**2.1 — Employee tab numbers are internally consistent**
Steps: `/reports`, Employee tab.
Expect: Breakdown sums to the total headcount shown.

**2.2 — Attendance tab reflects real check-in data**
Steps: Attendance tab, cross-reference against `/employees`/dashboard.
Expect: Plausible, non-zero figures matching reality.

**2.3 — Leave tab reflects real leave data**
Steps: Leave tab.
Expect: Consistent with `/leave/team`.

**2.4 — Payroll tab reflects a real pay run**
Steps: Payroll tab, cross-reference a finalized run.
Expect: Non-zero, plausibly matching figures.

**2.5 — Reports page is admin/hr only**
Steps: As manager, then employee, navigate to `/reports`.
Expect: Both redirected away.

## Suite 3 — Company Property

**3.1 — Create an item**
Steps: `/company/property`, "new item", fill fields including Purchase
cost `1200.50`.
Expect: New row, correctly formatted, no reload needed.

**3.2 — Oversized purchase cost is rejected cleanly**
Steps: Purchase cost `99999999999999`.
Expect: Clear validation error, not a raw database error.

**3.3 — Edit and change status**
Steps: Status → "Under maintenance", save.
Expect: Badge updates.

**3.4 — Delete**
Steps: Delete both test items.
Expect: Both removed.

**3.5 — Employees can't see or reach this page**
Steps: As employee, navigate to `/company/property`.
Expect: Redirected; no sidebar link either.

## Suite 4 — Company Document Library (HR-Only vs. Employee-Visible)

**4.1 — Upload one HR-only and one employee-visible document**
Steps: `/company/document-library`, create "QA Confidential Doc" (HR-only)
and "QA Public Policy Doc" (employee-visible).
Expect: Both appear in the HR-side list with correct visibility shown.

**4.2 — Employees only see the employee-visible one**
Steps: As employee, `/document-library`.
Expect: Only "QA Public Policy Doc" appears — the HR-only one must NOT
appear anywhere. High severity if it leaks through.

**4.3 — Employee can open/download the visible one**
Steps: Open/download "QA Public Policy Doc".
Expect: Succeeds.

**4.4 — HR can edit and delete both**
Steps: Edit one's category, then delete both.
Expect: Edit saves; both deletions succeed on both HR and employee
views.

---

# Part 17 — Module 44: Trial & Subscription Pause

*(Original: Script 17. **Critical**: Suite 3 below temporarily pauses
Company A for real. You MUST complete step 3.8 (restoring it to Active)
before moving on to Part 18, even if earlier steps in that suite fail —
every part after this one depends on these four accounts having normal
access. If interrupted partway through Suite 3, say so loudly and
explicitly.)*

## Suite 1 — A New Signup Gets a Real Trial

**1.1 — Pricing page links carry the chosen plan through to signup**
Steps: `/pricing`, click "Get Started free" under "Starter".
Expect: Lands on `/signup?plan=starter`; page indicates Starter was
picked.

**1.2 — Complete signup**
Steps: Company name "QA Trial Co", your name, a fresh email, a compliant
password. Submit.
Expect: Lands in the app dashboard directly (auto-confirm is on in this
environment).

**1.3 — Billing page shows the real trial state**
Steps: `/billing`.
Expect: "Free trial" badge, "Starter" plan, ~10 days left message. A
disabled "Pay with PayPal" button with a "coming soon" note. An "Export
your data" section present.

**1.4 — Normal functionality works during an active trial**
Steps: As this new admin, create a department.
Expect: Works completely normally.

## Suite 2 — Settings Hub Links to Billing

**2.1 — Billing entry appears in Company Settings**
Steps: `/company/settings` as any admin/hr account.
Expect: A "Billing & Subscription" card/link to `/billing`.

## Suite 3 — Super-Admin Subscription Override & Full Lockout Matrix

*(Uses Company A and QA Trial Co from Suite 1, in order — later steps
depend on earlier ones.)*

**3.1 — View the QA Trial Co subscription panel**
Steps: As super_admin, `/super-admin/companies`, open QA Trial Co's
detail page.
Expect: "Subscription" section: "Trialing", "starter", trial-end ~10 days
out.

**3.2 — Extend trial**
Steps: "Extend trial 10 days".
Expect: Toast confirms; trial-end moves further out.

**3.3 — Mark as paid/active**
Steps: "Mark as paid / active".
Expect: Status → "Active".

**3.4 — Pause Company A**
Steps: Navigate to Company A's own detail page, "Pause access".
Expect: Toast confirms; status → "Paused".

**3.5 — Manager/employee are fully locked out**
Steps: As `manager.compa@test.com`, try `/`, `/attendance`, `/leave/team`,
anywhere. Repeat as `employee.compa@test.com`.
Expect: Every page redirects to a plain "access paused" page — no data,
no nav, just a message and sign-out. No reachable check-in control.

**3.6 — HR/admin are limited to the billing page**
Steps: As `hr.compa@test.com`, try `/employees`, `/company/departments`,
`/reports`, anywhere else. Repeat as `admin.compa@test.com`.
Expect: Every one redirects to `/billing`, which loads normally showing
"Paused". `/profile/security` should ALSO still be reachable.

**3.7 — Export still works while paused**
Steps: On `/billing` as HR, "Export data".
Expect: A file downloads with real Company A records (recognizable
names), not empty, not another company's data.

**3.8 — Restore Company A — required, do not skip**
Steps: As super_admin, Company A's detail page, "Mark as paid / active".
Expect: Status returns to "Active".

**3.9 — Confirm full restoration**
Steps: Log in as all four Company A roles in turn, navigate normally.
Expect: All four have completely normal access again — no redirects, no
paused banners.

---

# Part 18 — Module 8b Phase 1: Shift Assignment History & Manager Shift-Change Requests

*(Original: Script 18)*

## Setup notes specific to this part

- **Prerequisite — two shifts needed.** As HR, `/company/shifts` — if
  only "Morning Shift" (9:00–5:00) exists, create "Evening Shift" (13:00,
  21:00, Mon–Fri, 15 min grace, Active).
- **Prerequisite — Eddie needs a starting shift.** As HR, set his
  "Shift" field to "Morning Shift" on his profile if not already set.

## Suite 1 — Navigation

**1.1 — Manager sees "Shift Requests" in the sidebar**
Steps: As `manager.compa@test.com`, check the sidebar.
Expect: A "Shift Requests" item links to `/shift-requests`.

**1.2 — HR/admin land on the review queue instead**
Steps: As HR, navigate to `/shift-requests`.
Expect: Redirected to `/shift-requests/review`. Same for admin.

**1.3 — Team Attendance has a "Request Shift Change" button for managers only**
Steps: As manager, `/attendance/team`.
Expect: Button visible near the date picker. As employee, `/attendance`
has no such control.

## Suite 2 — Manager Submits a Shift-Change Request

**2.1 — Submit a request for Eddie**
Steps: As manager, `/shift-requests`, "Request Shift Change" for Eddie,
choose "Evening Shift", effective date ~5 days out, optional reason,
submit.
Expect: Success toast; row appears under "Your Requests": Morning Shift
→ Evening Shift, "Pending", "Cancel" available.

**2.2 — It shows up in HR's review queue**
Steps: As HR, `/shift-requests/review`.
Expect: Same request: employee, shift change, effective date, requested
by Mona, "Pending", approve/reject icons.

**2.3 — It also shows up in the generic Approvals inbox**
Steps: As HR, `/approvals`.
Expect: A row summarizing the same change — same request as 2.2, not a
duplicate.

## Suite 3 — HR Approves (Future-Dated — Doesn't Apply Early)

**3.1 — Approve from the review page**
Steps: Click approve, optional note, "Approve".
Expect: Success toast; status → "Approved".

**3.2 — Eddie's CURRENT shift is unchanged today**
Steps: Open Eddie's profile.
Expect: "Shift" field still "Morning Shift".

**3.3 — Eddie's dashboard shows the upcoming change**
Steps: As Eddie, `/`.
Expect: "My Shift" card shows "Morning Shift" current, with an upcoming
change note.

**3.4 — Both parties are notified**
Steps: Check Eddie's notifications, then Mona's.
Expect: Both have an approval-decision notification, linking back
appropriately.

**3.5 — Approvals inbox no longer shows it as pending**
Steps: As HR, `/approvals`.
Expect: The row is gone from pending.

## Suite 4 — HR Rejects a Request

**4.1 — Manager submits a second request**
Steps: Submit another request for Eddie, back to "Morning Shift".
Expect: "Pending" under "Your Requests".

**4.2 — HR rejects it**
Steps: Reject with a note.
Expect: Status → "Rejected".

**4.3 — Rejection doesn't touch Eddie's shift or the earlier approval**
Steps: Check Eddie's profile and dashboard upcoming line.
Expect: Unaffected by the rejection.

**4.4 — Manager sees the rejected status**
Steps: As manager, `/shift-requests`.
Expect: "Rejected" shown.

## Suite 5 — Manager Cancels Their Own Pending Request, and Duplicate Blocking

**5.1 — Submit, then cancel**
Steps: Submit a third request, confirm "Pending", "Cancel".
Expect: Toast confirms; no longer pending. Gone from HR's queues too.

**5.2 — Only one pending request per employee at a time**
Steps: Submit a new pending request for Eddie, then try a second while
the first is still pending.
Expect: Blocked or a clear error — not a silent duplicate. Clean up
afterward.

## Suite 6 — Self-Approval Is Blocked (Edge Case)

**6.1 — Temporarily make HR Eddie's manager**
Steps: Note Eddie's current manager (Mona), change it to Helen HR.

**6.2 — Helen submits a request for her own new report**
Steps: As Helen, check whether `/shift-requests` is reachable/usable for
her (informational, not pass/fail).

**6.3 — HR cannot approve her own submitted request**
Steps: If 6.2 allowed a submission, try approving it as Helen. If not
applicable, skip with a note.
Expect: A clear error — "You cannot approve your own shift change
request." Request stays "Pending".

**6.4 — Restore Eddie's manager**
Steps: Set Eddie's manager back to Mona; clean up any leftover pending
request as HR.

## Suite 7 — Deactivated Shift Doesn't Break an Assigned Employee

**7.1 — Deactivate the shift Eddie is on**
Steps: As HR, deactivate "Morning Shift".
Expect: "Inactive" badge shows.

**7.2 — Eddie's own profile still shows it correctly**
Steps: Open Eddie's profile edit form.
Expect: "Shift" dropdown still shows "Morning Shift" — no blank, no
error, no silent switch.

**7.3 — But it's no longer offered for a DIFFERENT employee**
Steps: Open a different employee's Shift dropdown.
Expect: "Morning Shift" not selectable there.

**7.4 — Eddie's dashboard "My Shift" card still renders normally**
Steps: As Eddie, check dashboard.
Expect: Still shows "Morning Shift" with no error.

**7.5 — Reactivate it**
Steps: Re-check "Active" on Morning Shift.
Expect: Badge returns to "Active".

## Suite 8 — Effective Date Arrives (Optional)

**8.1 — Confirm the shift actually switches on the effective date**
Steps: If convenient once the effective date has passed, recheck Eddie's
profile/dashboard.
Expect: Both show "Evening Shift" as current.

## Suite 9 — Cleanup (Required)

Steps: Confirm Eddie's manager is Mona; confirm "Morning Shift" is
Active; confirm zero pending requests for Eddie. Leave the actual
approved shift change and any newly-created "Evening Shift" in place —
they're legitimate, not corrupted test data.

---

# Part 19 — Module 8b Phases 2 & 3: Attendance Policy, Payroll Wiring, Timezone Fixes, Dashboard/Team Display

*(Original: Script 19)*

## Setup notes specific to this part

- Known starting state: Eddie is currently on "Morning Shift" but has an
  approved future-dated move to "Evening Shift" (13:00–21:00, 15 min
  grace) effective 2026-09-19 — from Part 18. Every payroll test date
  below is after that, so Eddie will actually be on Evening Shift for
  all of them — expected, and what makes the per-shift-override suite
  meaningful.
- No `attendance_policies` configured yet; Company A's timezone is
  "UTC". Uses Dec 2026 / Jan–Apr 2027 for new test pay runs to avoid
  colliding with existing ones — if those exact months already have a
  run by the time you run this, pick the next open month and shift the
  dates below by the same offset.

## Suite 1 — Attendance Policy Settings Page

**1.1 — Not reachable by employee or manager**
Steps: As employee, navigate to `/company/attendance-policy`.
Expect: Redirected away. Same for manager.

**1.2 — Reachable from the Settings hub**
Steps: As HR, `/company/settings` → "Attendance Policy".
Expect: Lands on `/company/attendance-policy` with a "Company Default
Policy" card and a "Per-Shift Overrides" section.

**1.3 — Configure the company default**
Steps: "Configure", check "Deduct salary for late arrival", "Fixed
amount per late day", Amount `50`, leave caps/half-day off. Save.
Expect: "Attendance policy saved" toast; card shows the summary badges.

**1.4 — Add, edit, and delete a per-shift override**
Steps: "Add override" for "Morning Shift", fixed `99`, save; edit to
`77`, confirm the field shows `77` on reopen; delete it.
Expect: All three succeed; "Morning Shift" becomes selectable again
afterward.

## Suite 2 — A Late Check-In Becomes a Real Payroll Deduction

**2.1 — Enter a late check-in for Eddie**
Steps: As HR, `/attendance/team`, Dec 7, 2026, edit Eddie: Present,
Check-in `14:00`, save.
Expect: Saves without error (45 min late against Evening Shift's
13:00+15min grace).

**2.2 — Create a pay run covering that date**
Steps: `/payroll/runs`, "New pay run", December 2026.
Expect: New run's detail page; Eddie appears.

**2.3 — Confirm the deduction on Eddie's payslip**
Steps: Open Eddie's payslip breakdown.
Expect: "Late Deduction (deduction)" for exactly **$50.00**.

## Suite 3 — Daily and Monthly Caps

**3.1 — Reconfigure the default with caps**
Steps: Keep fixed `50`, set Max/day `30`, Max/month `40`. Save.

**3.2 — Two late days in one period**
Steps: Late check-ins (`14:00`) on Jan 6, 2027 and Jan 8, 2027.

**3.3 — Create the January pay run and check the total**
Steps: Create Jan 2027 run, open Eddie's breakdown.
Expect: "Late Deduction" reads exactly **$40.00** (not $100, not $60).

## Suite 4 — Half-Day Threshold Overrides the Per-Minute Formula

**4.1 — Reconfigure: smaller fixed amount, half-day threshold on**
Steps: Fixed `20`, clear caps, half-day on, threshold `90` minutes.

**4.2 — Below the threshold: normal formula applies**
Steps: Feb 8, 2027, Check-in `14:00` (45 min late). Create Feb 2027 run,
open breakdown.
Expect: "Late Deduction" reads exactly **$20.00**.

**4.3 — Reset that day, then go over the threshold**
Steps: Reset Feb 8 to `13:00` (on time). Enter Feb 10, 2027, Check-in
`15:30` (135 min late). Recompute. Open breakdown again.
Expect: A flat amount clearly larger than $20 (roughly half a day's
pay) — the exact figure isn't the point, just that it changed and
increased substantially rather than continuing the per-minute formula.

## Suite 5 — Exempt Statuses Are Never Deducted

**5.1 — A "late" check-in time with a Work From Home status**
Steps: Mar 8, 2027: Status "Work from home", Check-in `15:00`. Create
Mar 2027 run, open breakdown.
Expect: No "Late Deduction" line at all.

## Suite 6 — A Per-Shift Override Wins Over the Company Default

**6.1 — Distinct amounts on the default vs. Evening Shift**
Steps: Default fixed `25`, no half-day. Add "Evening Shift" override,
fixed `75`.

**6.2 — A late day for Eddie (who's on Evening Shift)**
Steps: Apr 6, 2027, Check-in `14:00`. Create Apr 2027 run, open
breakdown.
Expect: "Late Deduction" reads exactly **$75.00** — the override, not
$25.

## Suite 7 — Company-Timezone Correctness

**7.1 — Note the current timezone, then change it**
Steps: As admin, `/company/profile`, note "UTC", change to
`America/New_York`, save.

**7.2 — Eddie can still check in normally**
Steps: As Eddie, `/attendance`, "Check In" (if already checked in today,
that sub-step is inconclusive, not a failure).
Expect: Succeeds with no database/RLS error.

**7.3 — Restore the timezone**
Steps: Set it back to whatever was noted in 7.1.
Expect: Reverts cleanly.

## Suite 8 — Dashboard and Team-Attendance Shift Display

**8.1 — Team Attendance "Shift" column resolves per the SELECTED date**
Steps: View a date before Eddie's shift change, then one after.
Expect: Shows "Morning Shift" then "Evening Shift" respectively.

**8.2 — Dashboard "My Shift" card renders cleanly**
Steps: As Eddie, `/`.
Expect: "My Shift" card present, no error/blank state.

## Suite 9 — Regression: No Active Policy Means No Deduction

**9.1 — Disable everything on the default policy**
Steps: Uncheck both "Deduct salary for late arrival" and "Count as half
day after a threshold". Save.

**9.2 — Recompute December's run**
Steps: Recompute the December run from Suite 2. Open Eddie's breakdown
again.
Expect: The "Late Deduction" line is now gone entirely.

## Suite 10 — Cleanup

Steps: Confirm timezone back to "UTC". Leave the policy/override/pay
runs/attendance entries as-is — all disposable, documented test
artifacts.

---

# Part 20 — Timezone-Display Fix + Module 8b Phase 3 Display Follow-up

*(Original: Script 20 — a follow-up after Part 19's Suites 2–6 initially
looked blocked by what turned out to be a display-only bug: the
team-attendance edit dialog/table rendered times in the viewer's own
browser timezone instead of the company's. That's now fixed, and the
underlying payroll math from Part 19 has separately been confirmed
correct — this part only re-checks the display fix itself and Part 19's
Suite 8.)*

## Setup notes specific to this part

- Company A's timezone should currently be "UTC". Eddie has a
  confirmed-correct entry on **April 6, 2027** with check-in `14:00`
  from Part 19 Suite 6 — used here as a read-only known-good reference.

## Suite 1 — Timezone-Display Fix, Read-Only Sanity Check

**1.1 — A known-correct entry displays correctly under UTC**
Steps: As HR, `/attendance/team`, April 6, 2027. Check Eddie's Check-in
column, then open the edit dialog's Check-in field. Close without
saving.
Expect: Both show **2:00 PM** / `14:00`.

## Suite 2 — Timezone-Display Fix, Non-UTC Company

**2.1 — Switch Company A to a non-UTC timezone**
Steps: As admin, `/company/profile`, Time Zone → `America/New_York`,
save.

**2.2 — Enter a new check-in under the new timezone**
Steps: As HR, May 10, 2027: Present, Check-in `10:15`, save.
Expect: Saves without error.

**2.3 — Reopen it and confirm the value round-trips**
Steps: Reopen the edit dialog immediately.
Expect: Still `10:15`. Table column shows **10:15 AM**.

**2.4 — Restore the timezone**
Steps: Set Time Zone back to `UTC`, save.

**2.5 — The same entry now reads differently — this is correct, not a bug**
Steps: Recheck Eddie's May 10 Check-in time.
Expect: Likely shows a different clock time now — expected, since only
the timezone being read against changed, not the underlying instant.
Don't flag as a regression.

## Suite 3 — Personal Views Agree With the Team View

**3.1 — Eddie sees the same instant HR sees**
Steps: As Eddie, `/attendance`, find April 6, 2027.
Expect: Shows the same **2:00 PM** check-in HR saw in Suite 1.1.

## Suite 4 — Module 8b Phase 3 Display (Dashboard & Team Table)

**4.1 — Team Attendance "Shift" column**
Steps: As HR, `/attendance/team`, any recent date.
Expect: Eddie's row shows a "Shift" column value, not blank/error.

**4.2 — Dashboard "My Shift" card**
Steps: As Eddie, `/`.
Expect: "My Shift" card present with shift name and hours, no error.

## Suite 5 — Cleanup

Steps: Confirm timezone back to "UTC". Leave the May 10, 2027 test entry
as-is — disposable.

---

# Reporting Back (Master)

Report per Part, in the same table format each original script used:
Part | Suite | Pass count | Fail count | notes. For every FAIL, give
exact reproduction detail — the role used, the exact page/button/URL,
and what you saw instead of what was expected (exact numbers, exact
error text, exact dollar amounts where relevant).

## High-severity flags, consolidated from every part

Flag any of the following as **high severity** if it fails — these are
permission gaps, data-isolation gaps, data-integrity issues, or a
security-relevant control failing in the dangerous direction, not
cosmetic bugs:

- **Part 2**: Suite 1 (role enforcement) or Suite 2 (cross-company
  isolation) — any case where a restricted role/action actually
  succeeds, or another company's data is visible.
- **Part 3**: Suite 6.3 — HR-only document visible to a plain employee.
- **Part 4**: Suite 3 — wrong people showing up in a role's scoped
  search results. Suite 5.6 — a status dot appearing for a plain
  employee (should never happen).
- **Part 5**: Suite 2.2/3.5 — a manager seeing company-wide data instead
  of just their team.
- **Part 6**: Suite 5.8/5.9 — a plain employee able to create/edit
  company settings data.
- **Part 7 / Part 8**: any excluded role (manager on Benefits/Time
  Entries review) actually reaching or acting on those pages; any edit
  control found on the read-only Roles & Permissions page.
- **Part 9**: Suite 1 or Suite 2 failing in a NEW way (both have failed
  before under different root causes) — flag clearly as still broken
  after two separate fix attempts.
- **Part 10**: Suite 4.1 — a payroll-setting change retroactively
  altering a historical pay run's actual dates, not just its label.
- **Part 11**: any actually-executed JavaScript alert in Suite 1 (real
  XSS); any duplicate record created in Suite 4 (double-approval, two
  pay runs for one period).
- **Part 12**: Suite 2.3/2.4 — a multi-step approval chain not actually
  gating final status. Suite 3.4/4.4 — either deletion path corrupting
  or silently losing data instead of behaving as documented.
- **Part 13**: Suite 2.4 — a manager/employee able to create/edit/delete
  a calendar event. Suite 4.2/4.3 — approving/rejecting from the
  consolidated inbox NOT actually changing the underlying request's
  status on its own module page.
- **Part 14**: Suite 3.5 — reaching an app page by URL while an MFA code
  is still outstanding (auth bypass). Suite 3.9 — 2FA still required
  after being disabled (blocks every later part's use of this account).
  Suite 6.1 — the MFA gate misfiring for a non-enrolled account. Suite
  4.2 — the "other session" not actually being signed out.
- **Part 15**: Suite 3.3 — a submitted referral's details still editable
  by the referring employee.
- **Part 16**: Suite 4.2 — an HR-only document leaking to an employee.
  Suite 1.4/2.5 — a non-super-admin/manager/employee reaching a
  platform-wide or admin-only page. Suite 3.2 — a raw database error
  reaching the screen instead of clean validation.
- **Part 17**: Suite 3.5 — a manager/employee retaining ANY working
  functionality while the company is paused. Suite 3.6 — hr/admin
  reaching pages other than `/billing`/`/profile/security` while paused.
  Suite 3.7 — the export containing another company's data or being
  empty. Suite 3.9 — any of the four roles failing to fully restore
  (this would block every later part).
- **Part 18**: Suite 3.2 — Eddie's shift changing before its effective
  date. Suite 6.3 — a self-approval actually succeeding. Suite 7.2 —
  Eddie's shift field going blank/erroring/silently changing on a
  deactivated shift. Suite 5.2 — two pending requests for the same
  employee actually being accepted.
- **Part 19**: Suite 2.3/3.3/6.2 — a dollar amount not matching the
  exact stated figure. Suite 5.1 — ANY deduction on a Work From Home
  day. Suite 9.2 — a deduction persisting after the policy was fully
  disabled. Suite 7.2 — an actual RLS/database error (not just
  inconclusive due to clock timing).
- **Part 20**: Suite 1.1/2.3 — a check-in time not matching what was
  actually entered/previously confirmed. Suite 3.1 — the personal and
  team views disagreeing about the same instant.

Everything else (exact copy wording, cosmetic timing, whether a report
number is exactly right vs. "clearly derived from real data") is normal
severity — note it, don't block on it.
