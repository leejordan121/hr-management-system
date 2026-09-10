# HR Management System — Browser QA Test Script 4 (Regression Pack + Header Search + Team Attendance Hours/Status)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is a follow-up to Scripts 1–3. Suite 1 re-verifies two bugs fixed after
Script 3 ran. Suites 2–5 cover the new header search feature (nothing in
Scripts 1–3 touched it — it didn't exist yet). Suite 6 covers the new
Today/This week/This month hours and live status columns on Team
Attendance, also new since Script 3. Follow each case's "Steps" exactly and
compare against "Expect". Note PASS/FAIL for each, with a one-line note on
any FAIL. Don't stop after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2/3 (already
  provisioned, no signup needed):

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- **Suite 3.4 and 4.3 also need one `super_admin` account.** If you don't
  have credentials for one, ask whoever's coordinating this to set one up
  (same activation approach used for the accounts above), and skip just
  those two cases with a note if none is available.
- Suites 3.2/3.3 (manager/employee scoping) depend on at least one
  employee actually having a manager assigned in this test data. If Mona
  Manager currently has no direct reports and Eddie Employee has no
  manager set, assign one first: log in as `company_admin`, go to
  Employees, open Eddie Employee's profile, set his Manager field to Mona
  Manager, save. Leave this assignment in place afterward — later suites
  in this script also rely on it.

---

## Suite 1 — Regression Check (fixes made after Script 3)

**1.1 — Oversized file upload is rejected cleanly, not a crash**
Steps: As `hr`/`company_admin`, go to an employee's profile → Documents
tab → "Upload document". Attach a file over 10MB. Try to submit (or just
select the file, if the check fires on selection).
Expect: A clear "file is over 10MB" style error message — no navigation to
a raw Next.js error/crash screen, no blank page. Repeat once more on
Company → Document Library's "New document" dialog to confirm the same
fix applies there too.

**1.2 — Offboarding checklist is still visible after completion**
Steps: As `hr`/`company_admin`, go to `/offboarding/team`. Find (or
create, approve, and complete) an offboarding case that's already
"Completed". As that same offboarded employee (if you have their login),
or by re-checking the case as HR, view its history entry.
Expect: The completed case's exit checklist (4 items — assets returned,
access revoked, final settlement, exit interview) is still visible, not
just an exit-type + status badge with no detail.

---

## Suite 2 — Header Search: Expand/Collapse UX

**2.1 — Icon appears in the right place**
Steps: Log in as any role. Look at the top-right header icons.
Expect: A small search (magnifying glass) icon appears immediately before
the notification bell icon.

**2.2 — Click expands it into a text input**
Steps: Click the search icon.
Expect: It visibly grows into a text input box (not a popup dialog
elsewhere on the page) and the input is already focused, ready to type.

**2.3 — Typing shows a live results dropdown**
Steps: Type a few letters of a real test account's name (e.g. "hel" for
Helen HR).
Expect: A dropdown appears below the input showing matching people, each
with an avatar, name, and job title/department.

**2.4 — Empty input shows no dropdown**
Steps: Click the search icon to expand it, but don't type anything.
Expect: No dropdown appears while the input is empty.

**2.5 — No matches shows a clear empty state**
Steps: Type something nonsensical (e.g. "zzznomatch").
Expect: The dropdown shows a "No matches" message, not a blank dropdown
or an error.

**2.6 — Clicking outside collapses it back**
Steps: With the search expanded (with or without text typed), click
anywhere else on the page (not a result).
Expect: The search box shrinks back to just the icon, and any typed text
is cleared — expanding it again starts fresh.

**2.7 — Escape key also collapses it**
Steps: Expand the search, type something, press Escape.
Expect: Same as 2.6 — collapses back to the icon, text cleared.

---

## Suite 3 — Header Search: Role-Based Scoping

**3.1 — company_admin / hr search the whole company**
Steps: Log in as `admin.compa@test.com`, then separately as
`hr.compa@test.com`. For each, expand search and type a letter common to
several test names (e.g. "a").
Expect: All four Company A test accounts (Alice Admin, Helen HR, Mona
Manager, Eddie Employee) can be found — try each by name if a single
letter doesn't surface all of them.

**3.2 — manager sees their team, not the whole company**
Steps: Log in as `manager.compa@test.com`. Search for "Alice" (the
company_admin) and for "Helen" (HR) — neither should be a direct report.
Then search for "Eddie" (assuming the Setup step assigned Eddie to
report to Mona) and for "Mona" herself.
Expect: Alice and Helen do NOT appear in results. Eddie and Mona (herself)
DO appear.

**3.3 — employee sees their team (shared manager), not the whole company**
Steps: Log in as `employee.compa@test.com` (Eddie, who now reports to
Mona per Setup). Search for "Alice" and "Helen".
Expect: Neither appears. Searching "Mona" (his manager) and "Eddie"
(himself) should both appear. If another employee also reports to Mona,
searching for them should appear too (a teammate, not just his manager
and himself).

**3.4 — super_admin searches across every company** *(needs a super_admin
login — skip with a note if unavailable)*
Steps: Log in as the super_admin test account. Expand search, type a name
that exists in more than one company if you know of one, or just any
common test name.
Expect: Results can include people from different companies, and each
result's secondary line shows that person's company name (not just job
title/department) so same-named people from different companies aren't
confused.

---

## Suite 4 — Header Search: Click-Through Navigation

**4.1 — company_admin / hr land on the full HR profile**
Steps: As `hr.compa@test.com`, search for "Eddie" and click his result.
Expect: Navigates to his full employee profile page (with tabs like
Profile, Documents, Leave, etc.) — not the directory.

**4.2 — manager / employee land on the read-only Directory card**
Steps: As `manager.compa@test.com`, search for "Eddie" (assuming he's her
report per Setup) and click his result.
Expect: Navigates to `/directory` and a detail dialog for Eddie opens
automatically (not just the plain directory list with nothing selected).

**4.3 — super_admin lands on the platform users list, prefilled**
*(needs a super_admin login — skip with a note if unavailable)*
Steps: As the super_admin account, search for a person and click their
result.
Expect: Navigates to `/super-admin/users` with that person's email
already filled into the page's own search box, and that person visible in
the (filtered) table below it.

---

## Suite 5 — Header Search: Live Status Dot

*(As `hr.compa@test.com` or `admin.compa@test.com` for all of these —
plain employees intentionally never see this dot, confirmed in 5.6.)*

**5.1 — Checked-in employee shows a green dot**
Steps: Log in as `employee.compa@test.com` in one browser/tab and check in
via My Attendance (if not already checked in today). In another
session, log in as `hr.compa@test.com`, search for "Eddie".
Expect: A small green dot appears at the end of his name in the search
result.

**5.2 — On-break employee shows an orange dot**
Steps: Still as Eddie, start a break from My Attendance. As HR, search for
him again (re-expand the search so it refetches, or reload the page
first).
Expect: The dot is now orange instead of green.

**5.3 — Absent employee shows a red dot**
Steps: As `hr`/`company_admin`, go to `/attendance/team`, edit a test
employee's today entry, set Status to "Absent", save. Search for them.
Expect: Red dot appears for that person.

**5.4 — On-leave employee shows a blue dot**
Steps: As `hr`/`company_admin`, approve a leave request for a test
employee that covers today's date (create one as that employee first via
My Leave if none exists). Search for them.
Expect: Blue dot appears for that person.

**5.5 — No status yet shows no dot**
Steps: Search for a test employee who hasn't checked in today at all (and
isn't marked absent or on leave).
Expect: No dot appears next to their name — not a gray/default dot, just
absent entirely.

**5.6 — Plain employee never sees a status dot**
Steps: Log in as `employee.compa@test.com`. Search for their manager or a
teammate who currently has an active/on-break/absent/on-leave status per
the above.
Expect: No dot ever appears in an employee's own search results, for
anyone, regardless of that person's actual status. This is intentional
(the app doesn't grant a plain employee visibility into a colleague's
live attendance/leave state anywhere else either) — do not report this as
a bug.

---

## Suite 6 — Team Attendance: Hours & Live Status Columns

**6.1 — New columns are present**
Steps: As `hr`/`company_admin`, go to `/attendance/team`.
Expect: The table has columns in this order: Employee, Live status,
Check-in, Check-out, Worked, Today, This week, This month, Status (plus
an edit icon column for HR/admin).

**6.2 — Today's hours update live for someone still working**
Steps: Note the "Today" value for an employee currently checked in with
no checkout. Wait a couple of minutes (or check in a fresh test employee
right before checking), reload the page, check "Today" again.
Expect: The value increases across reloads for someone still actively
checked in — it's a running total "as of now", not frozen until checkout.

**6.3 — Live status column matches actual state**
Steps: Cross-reference the "Live status" badge against what Suite 5 set
up (an active employee, one on break, one absent, one on leave if you
did those steps).
Expect: Badge text matches: "Active" / "On break" / "Checked out" / "Not
checked in", consistent with each person's actual state.

**6.4 — A stale unclosed check-in from a PAST day doesn't inflate weekly
totals**
Steps: If you can find (or create, via the edit dialog, backdated to
yesterday or earlier) an attendance row with a check-in but no check-out
on a day before today, check that employee's "This week" total.
Expect: That old open day contributes nothing unusual to the weekly
total — it should NOT look like they've been "working" continuously from
that old check-in time all the way to now. (This was a real bug caught
and fixed before this feature shipped — worth specifically trying to
break again.)

**6.5 — Manager sees only their team here too**
Steps: Log in as `manager.compa@test.com`, go to `/attendance/team`.
Expect: Only her direct reports (and herself) appear — not the whole
company roster, and no edit icon column (editing is HR/admin-only).

**6.6 — Weekly total roughly matches manual addition**
Steps: For one employee with a few days of attendance history this week,
manually add up each individual day's worked time (you may need to
navigate day-by-day using the date picker/arrows to see each day's
"Worked" column, since that's still single-day). Compare to their "This
week" total.
Expect: The sum matches (today's contribution will be a live, growing
number if they're still checked in — use the value at the moment you
check).

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected. Flag Suite 3
failures (wrong people showing up in a role's search results) as **high
severity** — that's a data-scoping gap, not cosmetic. Flag Suite 5.6 as
**high severity** specifically if a dot DOES appear for a plain employee
(that would be a real access-control leak, the opposite of what's
expected).
