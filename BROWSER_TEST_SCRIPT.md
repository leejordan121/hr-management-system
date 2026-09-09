# HR Management System — Browser QA Test Script

Hand this whole file to a Claude agent that has browser/computer-use access.
It's written as a step-by-step script: follow each test case in order, do
exactly what "Steps" says, and compare what you see against "Expect". Note
PASS/FAIL for each case as you go, with a one-line note on any FAIL (what
you saw instead). Don't skip a suite because an earlier one failed — note
the failure and keep going, so one bug doesn't hide the rest of the report.

## Setup

- **App URL**: `http://localhost:3000` (if that doesn't load, try
  `http://localhost:3003` — the dev server falls back to another port when
  3000 is already taken by a different project on this machine; whichever
  one loads a "Sign in" or "Create your workspace" page is the right one).
- The dev server must already be running (`npm run dev` in the project
  folder) before you start — if neither port responds, stop and report that
  instead of guessing.
- You'll need a **real email inbox you can check** for Suite 1 (email
  confirmation) and Suite 3 (password reset) — those steps require clicking
  a link that gets emailed to you. If you don't have one handy, skip just
  those two "click the email link" steps and note them as "skipped, no
  inbox access" rather than failing them.
- Every "fresh signup" step needs a **new, never-used email address** —
  reuse will fail with "already registered", which is correct behavior, not
  a bug. Suffix a real inbox you control, e.g. `you+test1@gmail.com`,
  `you+test2@gmail.com`, so each still lands in the same inbox.
- Password rule to satisfy everywhere a new password is set: **at least 10
  characters, containing at least one letter and one number** (e.g.
  `TestPass1234`).

---

## Suite 1 — Signup & Email Verification

**1.1 — Fresh signup succeeds**
Steps: Go to `/signup`. Fill in Company name (anything), Your name
(anything), Work email (a fresh address, see Setup), Password
`TestPass1234`. Click "Create workspace".
Expect: Redirected to a "Check your email" page, not straight into the app.

**1.2 — Weak password rejected**
Steps: Go to `/signup`, fill the form with password `abc` (too short/no
number). Try to submit.
Expect: A validation error appears under the password field before any
network request happens; you're not redirected anywhere.

**1.3 — Duplicate email handled**
Steps: Go to `/signup` again, use the exact same email from 1.1, any
password meeting the rule.
Expect: Either a clear error is shown, or you're redirected to check-email
again without a crash — either is acceptable, but a raw error page or blank
screen is a FAIL.

**1.4 — Confirmation email works** *(needs real inbox)*
Steps: Check the inbox for the 1.1 signup, open the confirmation email,
click its link.
Expect: Lands you back in the app, logged in, on the dashboard (not an
error page). If you land on a page saying "Link expired or invalid",
that's a FAIL — note the exact URL you ended up on.

**1.5 — Resend confirmation**
Steps: On the check-email page from 1.1 (or do a fresh signup if that
session's gone), click "Resend email".
Expect: A success toast/message appears, no error.

---

## Suite 2 — Login & Account Lockout

*(Use the account confirmed in 1.4. If you skipped 1.4, note that and skip
this whole suite — you need a real login to test with.)*

**2.1 — Correct login succeeds**
Steps: Go to `/login`, enter the confirmed account's email and correct
password. Submit.
Expect: Redirected to the dashboard.

**2.2 — Wrong password shows a clear error**
Steps: Go to `/login`, enter the same email with a deliberately wrong
password. Submit.
Expect: An error message appears on the form (not a blank page or console
error), and you stay on `/login`.

**2.3 — Lockout after 5 failed attempts**
Steps: Repeat 2.2 four more times in a row (5 total wrong attempts).
Expect: On the 5th attempt, the error message changes to something about
too many attempts / try again later, mentioning a specific time.

**2.4 — Locked-out account can't log in even with the right password**
Steps: Immediately after 2.3, try logging in again with the CORRECT
password.
Expect: Still shows the lockout message, not a successful login — the
lockout should block the right password too, for the lockout window.

**2.5 — Forgot password link exists**
Steps: On `/login`, look next to the password field.
Expect: A "Forgot password?" link is visible and clickable.

---

## Suite 3 — Forgot / Reset Password

**3.1 — Request reset**
Steps: Go to `/forgot-password`. Enter any email (doesn't need to be real
for this step). Submit.
Expect: A generic "if that email exists, we've sent a link" style message
— it should NOT reveal whether the email is actually registered.

**3.2 — Reset link works** *(needs real inbox, needs a confirmed account)*
Steps: Request a reset for your real confirmed account's email. Check the
inbox, click the reset link. Enter a new password meeting the rule
(different from before). Submit.
Expect: Redirected to `/login`. Log in with the NEW password — it should
work.

---

## Suite 4 — Two-Factor Authentication (2FA)

*(Needs a logged-in session — use the account from Suite 1/2.)*

**4.1 — Find the Security page**
Steps: Log in. Click your name/avatar at the bottom of the sidebar, or go
to My Profile, and find a "Security" link/button. Click it (should go to
`/profile/security`).
Expect: A page with a "Two-factor authentication" section, currently
showing it's not enabled.

**4.2 — Enroll 2FA**
Steps: Click "Enable 2FA". A QR code and a text secret should appear.
*(You likely can't scan a QR code as a browser agent — that's fine, just
confirm the QR image and the secret text are both visibly rendered, not
broken/missing. Note this step as "enrollment UI verified, code entry not
testable without an authenticator app" and move on.)*
Expect: QR code image renders, secret text is visible and selectable.

**4.3 — Sign out of other sessions**
Steps: Still on `/profile/security`, find "Sign out of other sessions" and
click it.
Expect: A success message appears, no error.

**4.4 — Login history is visible**
Steps: Still on `/profile/security`, scroll to the login history section.
Expect: At least one row is visible (your own recent logins from Suite 2),
showing a date, device/browser info, IP, and a status badge.

---

## Suite 5 — Employee Invite & Auto-Generated Employee ID

*(As the Company Admin from Suite 1.)*

**5.1 — Invite without a branch/department set**
Steps: Go to Employees (sidebar). Click "Add employee". Fill in a fresh
email, a name, pick a role (e.g. HR), leave branch/department unset. Submit.
Expect: Success toast. The new row appears in the Employee Directory table.

**5.2 — Check the auto-generated ID**
Steps: Look at the "Employee ID" column for the row you just created.
Expect: A value like `EMP0001` — not blank, not "—".

**5.3 — Create a branch and department, then invite again**
Steps: Go to Company → Branches, add one called "New York". Go to Company
→ Departments, add one called "Online". Go back to Employees → Add
employee, this time set Branch = New York and Department = Online. Submit.
Expect: Success toast, new row appears.

**5.4 — Check the branch/department-based ID**
Steps: Look at the new row's Employee ID column.
Expect: A value like `NYO0001` (New York → "NY", Online → "O", then a
4-digit number) — not the generic `EMP...` pattern.

**5.5 — Resend invite**
Steps: Click into the employee from 5.1's profile page. Find "Resend
invite" near the top and click it.
Expect: Success toast (or a clear error if that account already completed
setup — either is correct depending on whether 5.1's invite was ever
accepted; just confirm it doesn't silently fail with no feedback at all).

---

## Suite 6 — Search by Name AND Employee ID

Do this same check on **all** of the following pages. For each: use the
search box, type the target employee's **full name** — confirm they show
up — then clear it and type their **exact Employee ID** (e.g. `EMP0001`)
instead — confirm they show up again from the ID alone.

- `/employees` (Employee Directory)
- `/directory` (Company Directory)
- `/payroll/salary-structures`
- `/requests/review`
- `/leave/team`
- `/expenses/team`
- `/benefits/review`
- `/offboarding/team`
- `/time-entries/review`
- `/approvals`

Expect for every page above: both the name search and the ID search
correctly filter to show the matching employee, and searching for
something nonsensical (e.g. `zzznomatch`) shows a clear "no matches" empty
state, not a blank table or crash.

---

## Suite 7 — Approval Flows (spot check, not exhaustive)

**7.1 — Leave request round trip**
Steps: As an employee, go to My Leave, submit a new leave request (any
type/dates available). As a manager/HR/admin, go to Leave Approvals, find
that request, approve it.
Expect: Status changes to "Approved" and the row still shows correctly
with the Employee ID column populated.

**7.2 — Employee request detail view**
Steps: As an employee, go to My Requests, submit a new request (any type).
As HR/admin, go to Requests Review, click directly on the row (not the
approve/reject icons) for that request.
Expect: A read-only detail dialog opens showing the description — clicking
the row itself (not just the action icons) should work.

**7.3 — Consolidated Approvals inbox**
Steps: Go to `/approvals` as a manager/HR/admin.
Expect: Any pending items from 7.1/7.2 show up here too, each with a type
badge, employee name, and Employee ID column.

---

## Suite 8 — Broad Smoke Test

For each URL below: navigate to it while logged in as Company Admin, and
confirm the page loads with no visible error message, no blank white
screen, and no browser console error (if you can check the console).
One line per page is enough: PASS, or FAIL + what you saw.

```
/
/profile
/attendance
/leave
/expenses
/payslips
/benefits
/referrals
/skills-certifications
/training
/document-library
/tasks
/goals
/reviews
/time-entries
/projects
/helpdesk
/notifications
/company/profile
/company/branches
/company/departments
/company/shifts
/company/leave-types
/company/expense-categories
/company/salary-components
/company/holidays
/company/policies
/company/announcements
/company/assets
/company/documents
/company/document-library
/company/property
/company/skills-certifications
/company/training
/company/benefits
/company/approval-chains
/company/roles-permissions
/company/audit-logs
/company/settings
/reports
/recruitment/positions
/recruitment/candidates
/recruitment/referrals
/onboarding
/offboarding
/payroll/salary-structures
/payroll/runs
/payroll/loans
```

---

## Suite 9 — Language Switching

Steps: Click the globe icon in the top-right header. Switch to Spanish,
then French, then Arabic, then back to English, checking the Dashboard
page after each switch.
Expect: Text visibly changes language each time (not just a flag icon).
For Arabic specifically: the whole layout should flip to right-to-left
(sidebar moves to the right side, text is right-aligned) — a FAIL is if
Arabic text renders but the layout stays left-to-right.

---

## Suite 10 — Dark / Light Mode

Steps: Click the sun/moon icon in the top-right header a few times.
Expect: Theme toggles between light and dark with no flash of unstyled
content, no console errors, and text stays readable (no white-on-white or
black-on-black) in both modes.

---

## Reporting back

At the end, summarize as a simple table: Suite | Pass count | Fail count |
notes. List every FAIL with enough detail (exact page URL, exact button
clicked, exact text seen) that it can be reproduced without re-running the
whole script.
