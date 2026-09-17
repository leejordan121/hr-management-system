# HR Management System — Browser QA Test Script 20 (New: Timezone-Display Fix + Module 8b Phase 3 Display, Follow-up to Script 19)

Hand this whole file to a Claude agent that has browser/computer-use
access. Context: Script 19's Suites 2–6 (the attendance-policy payroll
math) looked blocked by what appeared to be a check-in-time save bug —
turned out the database was correct the whole time, and the bug was
display-only: the team-attendance edit dialog and table rendered times in
the *viewer's own browser timezone* instead of the *company's configured
timezone*, so a correctly-stored 14:00 UTC check-in could render as 6:00
AM depending on the browser's local timezone. That's now fixed. The
underlying payroll math itself has since been independently confirmed
correct for every one of Script 19's suites (2, 3, 4, 5, 6, 9) by
recomputing directly against the database — you do NOT need to redo any
of that money math.

**This script exists for two narrower things only**: (1) confirm the
timezone-display fix actually works in a real browser, since it's brand
new code that's never had eyes on it, and (2) confirm Module 8b's Phase 3
dashboard/team-attendance display additions, which Script 19's Suite 8
never got a clear pass/fail reported for. Follow each case's "Steps"
exactly and compare against "Expect". Note PASS/FAIL for each. Don't stop
after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Test accounts (same as always):

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- Known state: Company A's timezone is currently "UTC". Eddie Employee
  has a confirmed-correct attendance entry on **April 6, 2027** with
  check-in `14:00` (this is real, verified data from Script 19's Suite 6
  — you'll use it as a read-only known-good reference in Suite 1, not
  something to re-test the math on).

---

## Suite 1 — Timezone-Display Fix, Read-Only Sanity Check

**1.1 — A known-correct entry displays correctly under UTC**
Steps: Log in as `hr.compa@test.com`, go to `/attendance/team`, navigate
to **April 6, 2027**. Look at Eddie Employee's Check-in column, then
click the edit (pencil) icon to open the dialog and look at the
Check-in field. Close without saving (Cancel or just navigate away).
Expect: Both the table cell and the dialog's Check-in field show
**2:00 PM** / `14:00` — matching exactly what was entered when this row
was created. (If either one showed something like 6:00 AM here, that
would mean the display fix didn't actually take.)

---

## Suite 2 — Timezone-Display Fix, Non-UTC Company

**2.1 — Switch Company A to a non-UTC timezone**
Steps: Log in as `admin.compa@test.com`, go to `/company/profile`,
change "Time Zone" to `America/New_York`, save.

**2.2 — Enter a new check-in under the new timezone**
Steps: As `hr.compa@test.com`, go to `/attendance/team`, navigate to a
date with no existing entry — **May 10, 2027**. Edit Eddie's entry:
Status "Present", Check-in `10:15`, save.
Expect: Saves without error.

**2.3 — Reopen it and confirm the value round-trips**
Steps: Immediately reopen the edit dialog for that same May 10 entry
(don't navigate away in between).
Expect: Check-in still shows exactly `10:15` — not shifted to some
other hour. Close the dialog. Check the table's Check-in column for
that row too.
Expect: Shows **10:15 AM**, consistent with the dialog.

**2.4 — Restore the timezone**
Steps: Back as `admin.compa@test.com`, set Company Profile's Time Zone
back to `UTC`, save.

**2.5 — The same entry now reads differently — this is correct, not a bug**
Steps: As `hr.compa@test.com`, go back to May 10, 2027 on
`/attendance/team` and look at Eddie's Check-in time again.
Expect: It will likely show a DIFFERENT clock time now (e.g. some hours
off from 10:15) — that's expected: the underlying stored instant never
changed, only which timezone's clock you're now reading it against
changed (UTC instead of America/New_York). This is not a regression;
don't flag it as one. Note what it shows for the record.

---

## Suite 3 — Personal Views Agree With the Team View

**3.1 — Eddie sees the same instant HR sees**
Steps: Log in as `employee.compa@test.com`, go to `/attendance`
(personal page). Scroll to his recent history and find **April 6,
2027**.
Expect: Shows the same **2:00 PM** check-in that HR saw for this date
in Suite 1.1 — the personal page and the team page must never disagree
about the same underlying instant.

---

## Suite 4 — Module 8b Phase 3 Display (Dashboard & Team Table)

**4.1 — Team Attendance "Shift" column**
Steps: As `hr.compa@test.com`, on `/attendance/team`, view any recent
date (e.g. today, or April 6, 2027).
Expect: Eddie Employee's row shows a "Shift" column with "Morning
Shift" or "Evening Shift" in it (whichever is correct for that date) —
not blank, not an error.

**4.2 — Dashboard "My Shift" card**
Steps: Log in as `employee.compa@test.com`, view the dashboard (`/`).
Expect: A "My Shift" card is present, showing his current shift name
and hours, with no error or blank state.

---

## Suite 5 — Cleanup

Steps:
1. Confirm Company A's timezone is back to "UTC" (Suite 2.4).
2. The May 10, 2027 test entry from Suite 2 can be left as-is — it's
   disposable test data, same as everything else from this feature's
   testing.

Expect: All three accounts can log in and navigate normally with no
leftover error states.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail.

Flag as **high severity**:
- Suite 1.1 or Suite 2.3 showing a check-in time that doesn't match what
  was actually entered/previously confirmed — that would mean the
  timezone-display fix didn't actually ship or has a remaining edge
  case.
- Suite 3.1 showing a different time than what HR sees for the exact
  same date/employee — that would mean the personal and team views have
  drifted apart again.

Everything else (Suite 2.5's specific "different" reading, cosmetic
details) is normal severity.
