# HR Management System — Browser QA Test Script 15 (Deep Dive: Recruitment, Referrals, Onboarding)

Hand this whole file to a Claude agent that has browser/computer-use access.
Recruitment, Referrals, and Onboarding each got one pass very early in this
project (Script 3) and haven't been touched since, while a lot of the
surrounding code has changed. This script goes deeper: more of each
module's actual state machine (draft/submit/withdraw/decline, not just the
one happy path), plus a specific thing to watch for on every mutation
below (see the note in Setup). Follow each case's "Steps" exactly and
compare against "Expect". Note PASS/FAIL for each, with a one-line note on
any FAIL. Don't stop after one failure — note it and keep going.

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

- **Watch for stale UI on every step below, not just what "Expect" says.**
  A previous script found and got fixed a bug where a toast says success,
  the database is actually correct, but the on-screen list/field keeps
  showing the old value until you reload or navigate away and back. The
  specific pages in this script were NOT part of that fix, so if you see
  that pattern anywhere in Suites 1-4, call it out explicitly as its own
  finding even if it's not what a given case's "Expect" line asked about —
  note which list/field was stale and which action caused it.

---

## Suite 1 — Recruitment Positions

**1.1 — Create a position with full details**
Steps: As `hr`/`company_admin`, go to `/recruitment/positions`. Click "New
position". Fill in Title (e.g. "QA Test Engineer"), pick a Department,
Location, Employment type, a Hiring manager, Min salary `50000` and Max
salary `70000`, and a description. Leave "Open" checked. Submit.
Expect: New position appears in the list, marked open/accepting
candidates, without needing a reload.

**1.2 — Max salary below min salary is rejected**
Steps: Create another position, set Min salary `80000` and Max salary
`60000`. Try to submit.
Expect: A validation error about max salary needing to be greater than or
equal to min salary — no new row created.

**1.3 — Closing a position**
Steps: Edit the position from 1.1, uncheck "Open"/"accepting candidates",
save.
Expect: The position now shows as closed in the list. Go to
`/recruitment/candidates` → "New candidate" and check whether this closed
position still appears as a choosable option. Note what you find either
way (not necessarily a fail — just report whether closed positions are
still selectable when adding a new candidate).

---

## Suite 2 — Candidate Pipeline

**2.1 — Add two candidates against the position from 1.1**
Steps: Reopen the position from 1.1 if you closed it. Go to
`/recruitment/candidates`. Add candidate "QA Candidate One" and "QA
Candidate Two" against it, both with real-looking emails.
Expect: Both appear with status "Applied".

**2.2 — Move one candidate to Hired**
Steps: Move "QA Candidate One" through the stages: Applied → Screening →
Interview → Second Interview → Offer → Hired, one step at a time.
Expect: Each change reflects immediately in the list (status badge
updates without a reload). No step lets you skip backward unexpectedly.

**2.3 — Reject the other candidate**
Steps: Move "QA Candidate Two" to "Rejected" directly (or however the UI
allows setting that status).
Expect: Status updates to "Rejected" immediately; the candidate is not
deleted, just marked rejected.

**2.4 — Reports reflect both outcomes**
Steps: Go to `/reports`, Recruitment tab.
Expect: The hired and rejected counts for this position are consistent
with what you just did (e.g. 1 hired, 1 rejected for this position, or
whatever the running totals should be if other test data already
exists — just confirm the numbers moved in the right direction, not that
they're some exact absolute value).

---

## Suite 3 — Employee Referrals (Full Lifecycle)

**3.1 — Save a referral as a draft (not submitted)**
Steps: Log in as `employee.compa@test.com`. Go to `/referrals`. Click "New
referral", pick the open position from 1.1, fill in a candidate name and
email, and click "Save as draft" (not "Save & submit").
Expect: A referral appears with status "Draft" — NOT sent to HR yet.

**3.2 — Edit the draft, then submit it**
Steps: Open that draft, change the candidate name slightly, click "Save &
submit".
Expect: Status changes to "Submitted"; the edited name is what's shown.

**3.3 — A submitted referral can no longer be freely edited**
Steps: Try to open/edit that same referral again.
Expect: No general edit form is available for a submitted referral — at
most a "Withdraw" action back to draft, nothing that lets you change the
candidate's details while it's submitted.

**3.4 — Withdraw and delete**
Steps: Click "Withdraw" on that referral (back to draft). Confirm it shows
"Draft" again with your edits intact. Then delete it.
Expect: Withdraw succeeds and shows draft again; delete removes it from
the list entirely (with a confirmation prompt first).

**3.5 — HR declines a referral**
Steps: As `employee`, submit a fresh referral (name it "QA Decline Test").
As `hr`/`company_admin`, go to `/recruitment/referrals`, find it, decline
it (with an optional note).
Expect: Status shows "Declined" on the HR side immediately. As the
employee again, check `/referrals` — the referral shows "Declined" with
no Withdraw/Edit/Delete actions available on it (this is the current
by-design terminal state — just confirm it matches, don't treat the
absence of a re-submit option as a failure on its own).

**3.6 — HR converts a referral to a candidate**
Steps: As `employee`, submit another fresh referral ("QA Convert Test")
against the position from 1.1. As `hr`/`company_admin`, go to
`/recruitment/referrals`, convert it to a candidate.
Expect: Toast confirms conversion; a new candidate named "QA Convert Test"
now appears in `/recruitment/candidates` with Source "Employee Referral".
The referral itself shows "Converted" and is no longer actionable.

---

## Suite 4 — Onboarding Checklist

**4.1 — Find or create an in-progress onboarding case**
Steps: As `hr`/`company_admin`, go to `/onboarding`. If the list is empty,
invite a new employee (Employees → Invite) to generate one.
Expect: The new hire appears with a joining date and a progress indicator
showing 0 (or however many) of the checklist items done.

**4.2 — Check off items one at a time**
Steps: Open that employee's profile → "Onboarding" tab. Check off the
checklist items one at a time, waiting a moment between each.
Expect: Each checkbox's state sticks after checking it (doesn't
un-check itself or revert). The progress count updates. Go back to
`/onboarding` (the list page) without reloading the browser tab —
does the progress shown there match what you just did, or is it stale
until you reload?

**4.3 — Mark onboarding complete**
Steps: Once all items are checked, click "Mark onboarding complete" (or
however it's labeled).
Expect: Confirmation the case is complete. Go back to `/onboarding` — does
this employee now show as fully complete (or drop off the in-progress
list, whichever this page does) immediately, or only after a reload?

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected.

Flag as **high severity**:
- Suite 3.3 failing (a submitted referral's candidate details can still be
  edited by the employee) — that would let a referrer alter what HR is
  reviewing after the fact.
- Any stale-UI finding from the Setup note that affects a page an admin
  or HR user would rely on for a real decision (e.g. the onboarding
  progress list, or the recruitment pipeline board) — list these
  separately from the numbered cases, with the exact page and action that
  triggered it.

Everything else (exact copy wording, whether a closed position stays
selectable in 1.3, exact report numbers in 2.4) is normal severity — note
it, don't block on it.
