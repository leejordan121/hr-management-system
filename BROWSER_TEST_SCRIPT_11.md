# HR Management System — Browser QA Test Script 11 (Input Robustness, Double-Submit, Mobile Layout)

Hand this whole file to a Claude agent that has browser/computer-use access.
Scripts 1–10 covered functional correctness across nearly every module at
the happy-path level. This script deliberately tries to break things a
different way: injecting unusual input into free-text fields, hammering
buttons rapidly, and shrinking the viewport to phone width. None of this
has been tested in any prior script. Follow each case's "Steps" exactly
and compare against "Expect". Note PASS/FAIL for each, with a one-line
note on any FAIL. Don't stop after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–10:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

---

## Suite 1 — Script/HTML Injection in Free-Text Fields

*(The goal: confirm text is always displayed as literal text, never
executed as HTML/JS. A PASS means the raw tags show up as visible text
somewhere, or are stored/rendered harmlessly — a FAIL is an actual alert
box popping up, broken page layout from unescaped HTML, or a blank/
crashed page.)*

For each field below, enter exactly this string (or adapt minimally to
fit the field's own validation, e.g. drop it into a text/textarea field
specifically, not a date or number field):
```
<script>alert('xss')</script><img src=x onerror=alert('xss')>
```

**1.1** — Expense description (`/expenses` → New expense → Description)
**1.2** — Company announcement body (`/company/announcements` → New
announcement → Body)
**1.3** — Company policy body (`/company/policies` → New policy → Body)
**1.4** — A helpdesk ticket message (`/helpdesk` → New ticket → describe
your question)
**1.5** — Employee profile "Notes" or similar free-text field, if one is
editable on `/employees/[id]`

Expect (all of 1.1–1.5): No JavaScript alert ever fires, on submission or
on any later page where that text is displayed back (list view, detail
view, review/approval view for HR). The literal `<script>` text may be
visible as plain text, or may be stripped — either is fine. An actual
executed alert popup, or a page that renders broken/blank because of the
injected markup, is a FAIL.

---

## Suite 2 — Search Boxes With Unusual Input

For each search box below, try three inputs in turn: a single `%`
(SQL wildcard), a single `'` (unescaped quote), and a long string of 200
repeated characters (e.g. `"a".repeat(200)`).

**2.1** — Header search (the icon next to the notification bell)
**2.2** — Employee Directory search (`/employees`)
**2.3** — Company Directory search (`/directory`)
**2.4** — Audit Log search (`/company/audit-logs`, admin/hr)

Expect (all): No error page, no blank crash, no raw database error message
displayed anywhere in the UI. Either a normal "no matches" empty state, or
(for `%`) potentially broader/narrower matches — but never an exception
surfacing to the screen.

---

## Suite 3 — Boundary and Invalid Numeric Input

**3.1 — Negative expense amount**
Steps: `/expenses` → New expense, enter `-50` as the Amount.
Expect: Rejected by validation before submission (inline error), not
silently accepted as a negative claim.

**3.2 — Zero-value loan**
Steps: As `hr`/`company_admin`, `/payroll/loans` → New loan, enter `0` as
Principal amount.
Expect: Rejected with a validation error — a $0 loan makes no sense and
shouldn't be creatable.

**3.3 — Absurdly large number**
Steps: `/expenses` → New expense, enter `99999999999999` as the Amount.
Expect: Either accepted and displayed correctly (no overflow/garbled
display, no crash), or cleanly rejected with a "too large" style
validation message — not a raw error or broken page.

**3.4 — Negative leave days / time entry hours**
Steps: `/time-entries` → New time entry, try entering a negative number
for Hours (e.g. `-4`).
Expect: Rejected by validation, not accepted.

**3.5 — Time entry hours over 24**
Steps: Try entering `30` for Hours on a single time entry.
Expect: Rejected — a single day can't have more than 24 hours logged
against it (the script that built this feature explicitly capped it at
24).

---

## Suite 4 — Double-Submit / Rapid Click Protection

**4.1 — Rapid-click "Create" on a new expense**
Steps: Fill in a valid new expense. Click "Submit" as many times as you
can in quick succession (or double-click it) before the dialog has a
chance to close.
Expect: Only ONE expense claim is created, not two or more duplicates in
the list.

**4.2 — Rapid-click "Approve" on the same request**
Steps: As `hr`/`company_admin`, find a submitted expense/time entry/leave
request. Click its Approve action twice in very quick succession.
Expect: No error, no duplicate approval record, and the request ends up
in a single consistent "Approved" state — not corrupted or double-
processed (e.g. don't see two separate approval notifications for the
same item, if you can check that easily).

**4.3 — Rapid-click "New pay run" creation**
Steps: As `hr`/`company_admin`, open the New Pay Run dialog for a month
that doesn't have a run yet. Click "Run payroll" twice rapidly.
Expect: Only one pay run is created for that period — the existing
"a pay run for this period already exists" validation should catch the
second click, not create two runs or crash.

---

## Suite 5 — Mobile / Narrow Viewport Layout

*(Resize the browser window down to roughly 375px wide — a typical phone
width — for all of these. If your tooling can't resize a real window,
use a device-emulation mode if available.)*

**5.1 — Dashboard is usable at phone width**
Steps: Log in as any role at 375px width, land on the dashboard.
Expect: No horizontal scrollbar on the page body itself; stat cards stack
vertically rather than getting cut off or overlapping. Sidebar either
collapses to a hamburger/menu icon or is otherwise reachable, not just
missing.

**5.2 — A data table scrolls internally, not the whole page**
Steps: At the same width, go to a page with a wide table (e.g.
`/attendance/team` with its many hours columns, or `/company/audit-logs`).
Expect: The table itself scrolls horizontally within its own container if
needed — the overall page body does not scroll sideways.

**5.3 — Header search still works at phone width**
Steps: At 375px, click the header search icon, type a name.
Expect: It still expands and shows results usably — not cut off past the
edge of the screen, not overlapping other header icons.

**5.4 — A form dialog is usable at phone width**
Steps: At 375px, open any "New X" dialog (e.g. New expense).
Expect: The dialog fits within the screen width, fields are reachable
and fillable, the submit button isn't cut off below the visible area
without being scrollable to.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the exact field/page, the exact
input used, and what you saw instead of what was expected. Flag any
actual executed JavaScript (a real alert popup) in Suite 1 as **high
severity** — that would be a genuine XSS vulnerability, not cosmetic.
Flag any duplicate record created in Suite 4 as **high severity** too,
since that's a data-integrity issue (e.g. a double-approved request or
two pay runs for the same period silently existing).
