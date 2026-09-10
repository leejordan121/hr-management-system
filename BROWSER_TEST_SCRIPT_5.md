# HR Management System — Browser QA Test Script 5 (Regression Pack + Absent/On-Break Dashboard Cards)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is a follow-up to Scripts 1–4. Suite 1 re-verifies two bugs fixed
after Script 4's results came in. Suites 2–4 cover the new "Employees
absent today" / "On break" dashboard cards and their drill-down filtering
on Team Attendance — none of that existed when Script 4 was written.
Follow each case's "Steps" exactly and compare against "Expect". Note
PASS/FAIL for each, with a one-line note on any FAIL. Don't stop after one
failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–4:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- Suites 2–4 work best if you have (or set up) at least: one employee with
  no check-in today (to be genuinely "absent"), one employee currently on
  an open break, and Eddie Employee still reporting to Mona Manager per
  earlier scripts' setup (if that assignment was undone, redo it: log in
  as `company_admin`, Employees → Eddie Employee → set Manager to Mona
  Manager → save).

---

## Suite 1 — Regression Check (fixes made after Script 4)

**1.1 — "Today" hours no longer oscillate while someone's on break**
Steps: Get an employee into an open break (My Attendance → Start break, or
reuse one already on break). As `hr`/`company_admin`, go to
`/attendance/team`. Note their "Today" hours value. Reload the page 4–5
times over about a minute, noting the value each time.
Expect: The value stays exactly the same across every reload — it must
NOT go up and down (e.g. 2h13m → 2h30m → 2h23m). It should only ever
increase, and only once they actually end the break.

**1.2 — Manager sees their own row on Team Attendance**
Steps: Log in as `manager.compa@test.com`. Go to `/attendance/team`.
Expect: Mona Manager's own row appears in the table (not just her
reports') — same date, live status, and hours columns as everyone else.

---

## Suite 2 — Dashboard Cards Exist and Are Scoped Correctly

**2.1 — HR/Admin dashboard shows both cards**
Steps: Log in as `hr.compa@test.com`, then separately as
`admin.compa@test.com`. Look at the dashboard's "Today" section.
Expect: Both an "Employees absent today" card and an "On break" card are
visible, each showing a number.

**2.2 — Manager dashboard shows both cards, team-scoped**
Steps: Log in as `manager.compa@test.com`. Look at the "My Team" section
of the dashboard.
Expect: Both cards appear here too. Their counts reflect only Mona's
direct reports (Eddie, per Setup) — NOT Mona's own status. If Mona
herself happens to be on break or absent right now, that should NOT be
reflected in her own dashboard card counts (spot-check: if Mona is
currently checked in and active, but Eddie is on break, "On break" should
show 1, counting only Eddie).

**2.3 — Employee dashboard does not show these cards**
Steps: Log in as `employee.compa@test.com`.
Expect: Neither an "Employees absent today" nor an "On break" card
appears anywhere on their dashboard — this is admin/HR/manager-only.

---

## Suite 3 — Click-Through and Filtering

**3.1 — Clicking "Employees absent today" filters the list**
Steps: As `hr`/`company_admin`, note the number on the "Employees absent
today" card, then click it.
Expect: Navigates to `/attendance/team` with a "Showing: absent today"
chip visible near the top, and the table shows only that many rows — all
of them people with no check-in for today (and not on leave/WFH/business
trip).

**3.2 — Clicking "On break" filters the list**
Steps: As `hr`/`company_admin`, note the number on the "On break" card,
then click it.
Expect: Navigates to `/attendance/team` with a "Showing: on break right
now" chip, and the table shows exactly that many rows — each one
currently mid-break (Live status column reads "On break").

**3.3 — Filter chip can be cleared**
Steps: From either filtered view in 3.1/3.2, click the "Clear" link/icon
next to the chip.
Expect: Returns to the normal, unfiltered Team Attendance view — the chip
disappears and the full team list reappears.

**3.4 — Filter persists across date navigation**
Steps: While a filter is active (from 3.1 or 3.2), use the "previous day"
arrow or the date picker to change the viewed date.
Expect: The filter chip is still showing after navigating to a different
date — the filter isn't silently dropped by changing dates.

**3.5 — Manager's card click-through is also scoped to their team**
Steps: As `manager.compa@test.com`, click her "On break" (or "Employees
absent today") card.
Expect: Lands on `/attendance/team?filter=on_break` (or `?filter=absent`)
showing only her own team's matching people — not the whole company, and
not showing her own row unless she herself matches that filter.

---

## Suite 4 — Absent/On-Break Definition Correctness

**4.1 — On approved leave does NOT count as absent**
Steps: As `hr`/`company_admin`, approve a leave request for a test
employee covering today (create one first via My Leave if needed, as
that employee). Confirm they have no check-in today. Check the "Employees
absent today" count and the filtered list.
Expect: That employee is NOT counted or listed as absent — being on
approved leave takes precedence over "no check-in."

**4.2 — Marked WFH or Business trip does NOT count as absent**
Steps: As `hr`/`company_admin`, go to `/attendance/team`, edit a test
employee's today entry, set Status to "Work from home" (leave check-in
blank). Check the absent count/list.
Expect: Not counted as absent, despite having no check-in — working
remotely is a valid non-office status, not an absence.

**4.3 — Someone simply not scheduled today doesn't count as absent**
Steps: If any test employee's shift doesn't include today as a working
day (or if no shifts are configured for this company at all, note that
as a limitation and skip this specific case), check whether they appear
in the absent count.
Expect: Not counted — the absent definition is based on being scheduled
to work today, not just "no check-in regardless of schedule."

**4.4 — On-break requires an actually-open break**
Steps: As a test employee, start a break, then end it (My Attendance →
Start break → End break). As `hr`/`company_admin`, check the "On break"
count/list immediately after.
Expect: That employee is no longer counted as on break once their break
has an end time — only a break with no end time counts.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact numbers
seen vs. expected, and what page/action produced it. Flag Suite 1 failures
as **regressions** specifically, since those were previously confirmed
fixed. Flag Suite 2.2/3.5 failures (manager seeing company-wide data
instead of just their team) as **high severity** — that's a data-scoping
gap, not cosmetic.
