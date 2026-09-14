# HR Management System — Browser QA Test Script 19 (New: Module 8b Phases 2 & 3 — Attendance Policy, Payroll Wiring, Timezone Fixes, Dashboard/Team Display)

Hand this whole file to a Claude agent that has browser/computer-use access.
The backend for this (the `attendance_policies` table, the late-deduction/
half-day math, the caps, the RLS fix on attendance self-check-in, and the
company-timezone helpers) has already been verified directly against the
database with 39 passing assertions covering every deduction type, the
half-day override, both caps, exempt statuses, timezone edge cases, and a
"no policy configured = zero impact" regression. This script is
specifically about what can only be checked in a real browser: the actual
settings-page UI, whether a late check-in genuinely turns into a real
dollar amount on a real payslip you can click into, and how the new shift
displays actually render. Follow each case's "Steps" exactly and compare
against "Expect". Note PASS/FAIL for each, with a one-line note on any
FAIL. Don't stop after one failure — note it and keep going.

**This script creates several real (draft) pay runs and touches Eddie's
real attendance/policy data.** That's expected and fine — draft pay runs
are disposable, and Suite 10 tells you exactly what state to leave things
in. Do the suites in order; several of them build on state left by an
earlier one.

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

- Known starting state (from prior scripts): Eddie Employee is currently
  on "Morning Shift" (9:00–5:00) but has an **approved, future-dated**
  move to "Evening Shift" (13:00–21:00, 15 min grace) effective
  2026-09-19. Every test date used below is well after that, so **for
  every payroll test in this script, Eddie will actually be on Evening
  Shift** — that's expected, not a bug, and it's exactly what makes
  Suite 6 (per-shift override) meaningful. If by the time you run this
  that approved change has already taken effect, Eddie's profile will
  simply show "Evening Shift" as current too — no different outcome.
- Company A has no `attendance_policies` configured yet (a clean slate)
  and its timezone is "UTC". Existing pay runs already cover Aug–Nov
  2026, so this script deliberately uses **Dec 2026 / Jan–Apr 2027** for
  new test pay runs to avoid colliding with real data. If any of those
  specific months turn out to already have a pay run by the time you run
  this, just pick the next open month and adjust the dates below by the
  same offset.

---

## Suite 1 — Attendance Policy Settings Page

**1.1 — Not reachable by employee or manager**
Steps: Log in as `employee.compa@test.com`, navigate to
`/company/attendance-policy` directly.
Expect: Redirected away (to `/`). Repeat as `manager.compa@test.com` —
same redirect.

**1.2 — Reachable from the Settings hub**
Steps: Log in as `hr.compa@test.com`, go to `/company/settings`. Find
"Attendance Policy" under the HR section, click it.
Expect: Lands on `/company/attendance-policy`, showing a "Company
Default Policy" card (with a "Configure" button, since none exists yet)
and a "Per-Shift Overrides" section below it.

**1.3 — Configure the company default**
Steps: Click "Configure" on the default card. In the dialog: check
"Deduct salary for late arrival", set "Deduction type" to "Fixed amount
per late day", "Amount" to `50`. Leave the daily/monthly caps blank and
"Count as half day after a threshold" unchecked. Save.
Expect: "Attendance policy saved" toast. The default card now shows
badges summarizing the late-deduction type and that Half Day is off.

**1.4 — Add, edit, and delete a per-shift override**
Steps: Click "Add override". Choose "Morning Shift", check "Deduct
salary for late arrival", type "Fixed amount per late day", amount `99`,
save. Confirm it appears in the overrides table for "Morning Shift"
with an "Active" badge under Late Deduction. Reopen it (Edit), change
the amount to `77`, save, reopen it again to confirm the Amount field
now shows `77`. Then delete it (⋯ menu → Delete → confirm).
Expect: All three steps succeed with the expected toasts, and after
deletion "Morning Shift" is gone from the overrides table and becomes
selectable again in "Add override"'s shift picker.

---

## Suite 2 — A Late Check-In Becomes a Real Payroll Deduction

**2.1 — Enter a late check-in for Eddie**
Steps: Log in as `hr.compa@test.com`. Go to `/attendance/team`, use the
date picker to go to **Monday, Dec 7, 2026**. Click the edit (pencil)
icon on Eddie Employee's row. Set Status to "Present", Check-in to
`14:00`, save.
Expect: Saves without error. (Evening Shift starts 13:00 with a 15-min
grace, so 14:00 is 45 minutes late.)

**2.2 — Create a pay run covering that date**
Steps: Go to `/payroll/runs`, click "New pay run", pick Month =
December, Year = 2026, submit.
Expect: Lands on the new run's detail page. Eddie Employee appears in
the payslip list.

**2.3 — Confirm the deduction on Eddie's payslip**
Steps: Click the line-items icon on Eddie's payslip row.
Expect: A breakdown dialog opens showing "Basic salary", any other
components, and a line reading "Late Deduction (deduction)" for exactly
**$50.00** — the fixed amount you configured, since nothing caps it and
there's only one late day this period. Total deductions and net pay
reflect it.

---

## Suite 3 — Daily and Monthly Caps

**3.1 — Reconfigure the default with caps**
Steps: Back on `/company/attendance-policy`, edit the Company Default:
keep "Fixed amount per late day" at `50`, set "Max deduction per day" to
`30`, set "Max deduction per month" to `40`. Save.

**3.2 — Two late days in one period**
Steps: On `/attendance/team`, enter a late check-in for Eddie on
**Wednesday, Jan 6, 2027** (Check-in `14:00`) and again on **Friday,
Jan 8, 2027** (Check-in `14:00`).

**3.3 — Create the January pay run and check the total**
Steps: `/payroll/runs` → New pay run → January 2027. Open Eddie's
payslip breakdown.
Expect: "Late Deduction" reads exactly **$40.00** — NOT $100 (2×$50
uncapped) and NOT $60 (2×$30 daily cap). This proves both caps are
live: each day's $50 gets capped to $30 by the daily cap, then the
running monthly total stops at $40 (day one contributes $30, day two
only the remaining $10).

---

## Suite 4 — Half-Day Threshold Overrides the Per-Minute Formula

**4.1 — Reconfigure: smaller fixed amount, half-day threshold on**
Steps: Edit the Company Default: change "Fixed amount per late day" to
`20`, clear both caps (blank), check "Count as half day after a
threshold", set the threshold to `90` minutes. Save.

**4.2 — Below the threshold: normal formula applies**
Steps: On `/attendance/team`, enter a late check-in for Eddie on
**Monday, Feb 8, 2027** (Check-in `14:00` — 45 min late, below the
90-min threshold). Create a pay run for February 2027. Open Eddie's
payslip breakdown.
Expect: "Late Deduction" reads exactly **$20.00** (the fixed amount —
still below the half-day threshold).

**4.3 — Reset that day, then go over the threshold**
Steps: Edit Feb 8's entry back to Check-in `13:00` (on time — removes
its contribution). Now enter a late check-in on **Wednesday, Feb 10,
2027** (Check-in `15:30` — 135 min late, over the 90-min threshold).
Recompute the February pay run (there's a "Recompute" button on the
run's detail page). Open Eddie's payslip breakdown again.
Expect: "Late Deduction" is now a **flat amount clearly different from
and substantially larger than $20.00** — a half-day is roughly half a
full day's pay, so expect something well above $20 (plausibly $50–100
for this employee, though the exact figure isn't the point). What
matters: it changed, it's non-zero, and it did NOT just keep growing
the same $20 formula further — that would mean the half-day override
isn't actually replacing the per-minute math.

---

## Suite 5 — Exempt Statuses Are Never Deducted

**5.1 — A "late" check-in time with a Work From Home status**
Steps: On `/attendance/team`, enter an entry for Eddie on **Monday, Mar
8, 2027**: Status = "Work from home", Check-in = `15:00` (a clearly
late time by the clock). Save. Create a pay run for March 2027. Open
Eddie's payslip breakdown.
Expect: No "Late Deduction" line at all — a WFH day (or leave, holiday,
weekend, business trip) never accrues a late deduction, no matter what
check-in time is on record.

---

## Suite 6 — A Per-Shift Override Wins Over the Company Default

**6.1 — Distinct amounts on the default vs. Evening Shift**
Steps: On `/company/attendance-policy`, edit the Company Default: switch
back to no half-day (uncheck it), "Fixed amount per late day" = `25`,
no caps. Then click "Add override", choose "Evening Shift", "Deduct
salary for late arrival" on, "Fixed amount per late day" = `75`, save.

**6.2 — A late day for Eddie (who's on Evening Shift)**
Steps: On `/attendance/team`, enter a late check-in for Eddie on
**Tuesday, Apr 6, 2027** (Check-in `14:00`). Create a pay run for April
2027. Open Eddie's payslip breakdown.
Expect: "Late Deduction" reads exactly **$75.00** — the Evening Shift
override, NOT the $25 company default. Confirms shift-specific policies
correctly take precedence for an employee on that shift.

---

## Suite 7 — Company-Timezone Correctness

**7.1 — Note the current timezone, then change it**
Steps: As `admin.compa@test.com`, go to `/company/profile`. Note the
current "Time Zone" value (should be "UTC"). Change it to
`America/New_York`, save.

**7.2 — Eddie can still check in normally**
Steps: Log in as `employee.compa@test.com`, go to `/attendance` (his
own page, not the team one). Click "Check In" (or the remote/WFH
variant if that's what's offered). If he already has a record for
today (e.g. from earlier testing) and the button is disabled/shows
"already checked in", that's not a failure — it just means there's
nothing new to click; note it and move on, this case is inconclusive
rather than a pass or fail.
Expect: If a fresh check-in was possible, it succeeds with a normal
confirmation — no database/RLS error. This is the important one: before
this feature's timezone fix, a non-UTC company's own employees could
get silently rejected by a stale UTC-based date check during part of
the day. Today's exact clock time determines whether this particular
scenario would even have reproduced the old bug, so a clean success
here is the expected (and correct) outcome either way — just confirm
there's no error.

**7.3 — Restore the timezone**
Steps: Back as `admin.compa@test.com`, set Company Profile's Time Zone
back to `UTC` (or whatever you noted in 7.1), save.
Expect: Reverts cleanly.

---

## Suite 8 — Dashboard and Team-Attendance Shift Display

**8.1 — Team Attendance "Shift" column resolves per the SELECTED date**
Steps: As `hr.compa@test.com` (or a manager), go to `/attendance/team`.
Use the date picker to view a date BEFORE 2026-09-19 (Eddie's shift
change date) — e.g. Sept 15, 2026.
Expect: Eddie's row shows "Morning Shift" in the Shift column.
Steps: Now page forward to a date ON or AFTER 2026-09-19 — e.g. any date
in Suite 2 through 6 above.
Expect: Eddie's row shows "Evening Shift" instead — the column tracks
the shift that actually applied on that specific date, not just "his
shift today".

**8.2 — Dashboard "My Shift" card renders cleanly**
Steps: Log in as `employee.compa@test.com`, view the dashboard (`/`).
Expect: A "My Shift" card is present showing his current shift (name
plus hours, or an upcoming-change line if one is still pending) with no
error or blank state.

---

## Suite 9 — Regression: No Active Policy Means No Deduction

**9.1 — Disable everything on the default policy**
Steps: On `/company/attendance-policy`, edit the Company Default:
uncheck BOTH "Deduct salary for late arrival" and "Count as half day
after a threshold". Save.

**9.2 — Recompute December's run**
Steps: Go back to the December 2026 pay run from Suite 2 (still has
Eddie's Dec 7 late check-in on record). Click "Recompute". Open Eddie's
payslip breakdown again.
Expect: The "Late Deduction" line is now GONE entirely — with the
policy disabled, the same on-record late check-in produces zero payroll
impact. This is the same "fully optional, zero impact when unconfigured"
guarantee already verified at the database level, now confirmed to
actually flow through a real recompute in the UI.

---

## Suite 10 — Cleanup

Steps, in order:
1. Confirm Company A's timezone is back to "UTC" (Suite 7.3 — verify
   even if you're not sure it stuck).
2. Leave the Company Default and Evening Shift override policies as they
   are (disabled default from Suite 9, $75 Evening Shift override from
   Suite 6) — this is fine to leave configured; it doesn't silently
   break anything for other tests, and future scripts can reconfigure it
   as needed. Note in your report whatever state you left it in.
3. The five draft pay runs created (Dec 2026, Jan/Feb/Mar/Apr 2027) are
   expected, disposable test artifacts — there's no delete-pay-run
   feature in the UI, so leave them. Note their existence in your report
   so nobody's confused finding them later.
4. Eddie's attendance entries on the test dates (Dec 7, Jan 6, Jan 8,
   Feb 8 and 10, Mar 8, Apr 6) can be left as-is — same reasoning.
5. If you deleted the Morning Shift override in 1.4 as instructed, no
   further action needed there.

Expect: All four accounts can log in and navigate normally with no
leftover error states.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected.

Flag as **high severity**:
- Suite 2.3 or Suite 3.3 or Suite 6.2 showing a dollar amount that
  doesn't match the exact figure stated (these are precise, deterministic
  math — a mismatch means the deduction engine itself is wrong, not just
  a display quirk).
- Suite 5.1 showing ANY late deduction for a Work From Home day — that's
  the exempt-status rule breaking, which would mean real money gets
  wrongly deducted from someone legitimately working remotely.
- Suite 9.2 still showing a "Late Deduction" line after the policy was
  fully disabled — that would mean a company that never touches this
  settings page could still see unexplained deductions, which must never
  happen.
- Suite 7.2 failing with an actual error (not just "inconclusive because
  of the current clock time") — a genuine RLS/database rejection there
  means the timezone fix didn't actually ship.

Everything else (exact toast wording, the precise half-day dollar figure
in 4.3, cosmetic details) is normal severity — note it, don't block on
it.
