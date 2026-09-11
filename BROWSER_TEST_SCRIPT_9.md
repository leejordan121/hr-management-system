# HR Management System — Browser QA Test Script 9 (Long-Pending Regression Checks + Super-Admin, Finally Unblocked)

Hand this whole file to a Claude agent that has browser/computer-use access.
Two database migrations that were flagged several scripts ago sat
unapplied for a long time and have only just now actually been applied —
this script is the first real chance to verify either of them live through
the UI. It also finally has real `super_admin` credentials, closing a gap
that's been skipped in the last two scripts. Follow each case's "Steps"
exactly and compare against "Expect". Note PASS/FAIL for each, with a
one-line note on any FAIL. Don't stop after one failure — note it and keep
going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–8:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- **New this time — a real `super_admin` account:**

| Role | Email | Password |
|---|---|---|
| `super_admin` | `superadmin@test.com` | `TestPass1234` |

---

## Suite 1 — Login Lockout Attempts-Remaining Warning (long-pending, first real check)

*(This was flagged as broken back in Script 4, diagnosed as a database
migration that had never been applied, and has been sitting unfixed since
— it was just applied for the first time. This is the first time this can
actually be tested.)*

**1.1 — First wrong attempt shows a specific remaining-attempts warning**
Steps: Go to `/login`. Enter `manager.compa@test.com` with a deliberately
wrong password. Submit.
Expect: The error message specifically mentions attempts remaining before
a temporary lockout (e.g. "4 attempts remaining..."), not just a generic
"Invalid email or password."

**1.2 — Warning count decreases each attempt**
Steps: Repeat with a wrong password two more times (3 total wrong
attempts so far).
Expect: Each error message shows a lower remaining-attempts count than
the last.

**1.3 — Final warning before lockout is distinct**
Steps: Submit a 4th wrong password (matching the max of 5 — this should
be the last one before lockout).
Expect: The message changes to something indicating this is the last
attempt before lockout, distinct wording from the earlier "N attempts
remaining" messages.

**1.4 — Lockout actually triggers on the next attempt**
Steps: Submit one more wrong password (5th total).
Expect: Now shows the actual lockout message with a specific retry time,
and the account is genuinely locked — confirm by trying the CORRECT
password right after; it should still be rejected with the lockout
message, not log in.

---

## Suite 2 — Withdraw-from-Rejected (regression, first UI-level check)

*(This was found broken in Script 8 — the withdraw button appeared on
rejected items but silently did nothing. Root cause was a database
permission layer, now fixed and already verified via a direct script-level
test; this is the first check through the actual UI.)*

**2.1 — Rejected expense withdraws for real this time**
Steps: As `employee.compa@test.com`, submit a new expense claim. As
`manager.compa@test.com`, reject it. As the employee, click the withdraw
icon on the rejected claim, then reload the page.
Expect: Status is genuinely "Draft" after reload — not still "Rejected".
Edit it and resubmit to confirm the full cycle works.

**2.2 — Rejected time entry withdraws for real**
Steps: Same pattern — log and submit a time entry, get it rejected by
`hr.compa@test.com`, withdraw it as the employee, reload.
Expect: Status is genuinely "Draft" after reload.

**2.3 — Rejected benefit claim withdraws for real**
Steps: Same pattern for a benefit claim (submit, HR rejects, employee
withdraws, reload).
Expect: Status is genuinely "Draft" after reload.

---

## Suite 3 — Super-Admin: Companies & Inquiries (finally unblocked)

**3.1 — Log in as super_admin**
Steps: Log in with the super_admin credentials above.
Expect: Lands on a distinct super-admin dashboard (platform-wide stats,
not a single company's workforce numbers).

**3.2 — Header search works platform-wide for super_admin**
Steps: Use the header search icon, search for a name that exists in
Company A (e.g. "Eddie").
Expect: Result appears showing the person's company name for context
(confirming this search spans companies, not just one).

**3.3 — Create a company**
Steps: Go to `/super-admin/companies`, click "New company". Enter a
Company name (confirm the Slug auto-fills from it). Submit "Create
company".
Expect: New company appears in the list with status "Active".

**3.4 — Deactivate and reactivate a company**
Steps: Click "Deactivate" on that new company. Confirm the badge changes
to "Inactive". Click the button again (now "Activate").
Expect: Both toggles work; badge reflects each state correctly.

**3.5 — Edit a company's profile from the detail page**
Steps: Click the company's name to open its detail page. Change some
field in the General or Contact section. Click "Save changes".
Expect: Saves successfully.

**3.6 — Contact inquiries**
Steps: Go to `/super-admin/inquiries`. If empty, submit a message via the
public `/contact` page first (name/work email/company/message), then
come back.
Expect: The submitted inquiry appears with status "New". Click "Mark
reviewed" — status changes to "Reviewed". Click again ("Mark new") —
status reverts.

**3.7 — Clean up the test company**
Steps: Deactivate (don't worry about deleting) the company created in
3.3, since it's just test data.
Expect: No error.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and the exact message or number seen vs. expected. Suite 1 and
Suite 2 have both failed before under very similar conditions (Suite 1 as
a silently-missing feature, Suite 2 as a silent no-op) — if either fails
again in a new way this time, flag it clearly as still broken after two
separate fix attempts, since that would mean the underlying issue is
different from what was previously diagnosed.
