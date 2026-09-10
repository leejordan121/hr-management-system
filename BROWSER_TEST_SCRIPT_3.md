# HR Management System — Browser QA Test Script 3 (Regression Pack + Recruitment, Onboarding, Offboarding, Loans, Documents)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is a follow-up to `BROWSER_TEST_SCRIPT.md` and `BROWSER_TEST_SCRIPT_2.md`.
Suite 1 specifically re-verifies bugs found and fixed after those two scripts
ran — confirm they actually landed. Suites 2–6 cover employee-lifecycle
features neither script touched at all: recruitment, onboarding, the
offboarding exit checklist, loans (and how they deduct from payroll), and
document uploads. Follow each case's "Steps" exactly and compare against
"Expect". Note PASS/FAIL for each, with a one-line note on any FAIL. Don't
stop after one failure — note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Script 2 (already provisioned,
  no signup needed):

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

If any of these logins fail (e.g. the database was reset), sign up a fresh
company and invite one HR, one manager, and one employee account yourself
before continuing — password rule: at least 10 characters, one letter, one
number.

---

## Suite 1 — Regression Check (fixes made after Scripts 1 & 2)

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
lockout (not just a generic "invalid email or password"). Repeat with wrong
passwords two more times (3 total) — the remaining-attempts count should
decrease each time. Finish by logging in with the CORRECT password so the
account isn't left near-locked for the rest of this script.

**1.3 — Salary structure "Effective from" edit actually persists**
Steps: As `company_admin`/`hr`, go to Payroll → Salary Structures. Open the
Edit dialog for any employee with an existing structure. Change "Effective
from" to a different date (e.g. one week earlier) without changing
anything else. Save. Reload the page and reopen the same employee's Edit
dialog.
Expect: The date you set is still there — it must NOT have reverted to the
old value. (This was a real, confirmed bug — changing the date used to
silently create a second, orphaned structure row instead of moving the
original.)

**1.4 — Payroll errors are visible, not just a toast**
Steps: As `company_admin`/`hr`, go to Payroll → Runs. Click "New pay run"
and pick a month/year that already has a pay run (any period you or an
earlier test already created — check the list first). Submit.
Expect: An error message stays visible **inside the dialog** (not just a
toast that can disappear before you read it), saying a pay run for that
period already exists. The dialog does not silently close.

**1.5 — Attendance date header matches today**
Steps: As any role, go to `/attendance` (or check the "My Attendance"
widget on the dashboard). Note the displayed date/day.
Expect: Matches today's actual real-world date exactly (weekday, month,
day) — no one-day-off discrepancy.

---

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
by step: Screening → Interview → Offer → Hired (each change should toast
"Status updated" or similar).
Expect: Each transition succeeds with no error; final status shows
"Hired".

**2.4 — Hiring rate reflects the hire**
Steps: Go to `/reports`, Recruitment tab.
Expect: The hired candidate counts toward "Hired" / hiring rate for this
position's data — the numbers should be internally consistent with what
you just did (e.g. if this was the only candidate, hiring rate is 100%).

**2.5 — Employee referral round trip**
Steps: Log in as `employee`. Go to `/referrals`. Click "New referral",
pick the position from 2.1 (re-open it first if it's no longer "Open"),
fill in a candidate name and email, click "Save & submit".
Expect: Referral appears with status "Submitted".

**2.6 — HR converts the referral**
Steps: Log in as `hr`/`company_admin`. Go to `/recruitment/referrals`. Find
the submitted referral, click the checkmark ("Convert to candidate
referral"), confirm.
Expect: Toast "Referral converted to candidate" (or similar); a new
candidate now exists in `/recruitment/candidates` for that referred
person.

---

## Suite 3 — Onboarding Checklist

**3.1 — Find an in-progress onboarding case**
Steps: As `hr`/`company_admin`, go to `/onboarding`. If empty, invite a
brand-new employee first (Employees → Add employee) to generate one.
Expect: The new employee appears in the list with a "Progress" column
showing something like "0 of 10 complete".

**3.2 — Complete the checklist**
Steps: Click into that employee's profile (`/employees/[id]`), open the
"Onboarding" tab. Check off each of the 10 items one at a time (no save
button needed — each should apply immediately).
Expect: The "{done} of {total} complete" counter updates after each click;
after all 10 are checked, a "Mark onboarding complete" button becomes
enabled.

**3.3 — Finalize onboarding**
Steps: Click "Mark onboarding complete".
Expect: Toast confirms completion; the checklist is now locked
(checkboxes disabled); status badge shows "Completed". Back on
`/onboarding`, this employee should show "10 of 10" or drop off an
"in progress" filter if one exists.

---

## Suite 4 — Offboarding Exit Checklist (deeper than Script 2's status check)

**4.1 — Create and approve a case**
Steps: As `hr`/`company_admin`, go to `/offboarding/team`. Click "New
offboarding case". Pick a test employee (not one you need active for
other suites), Exit type "Resignation", fill in a last working day.
Create it. Then click Approve (checkmark icon) on that new "Requested"
row.
Expect: Case status moves to "active" ("In progress").

**4.2 — Work through the exit checklist**
Steps: Click "Manage" on the now-active case. Check off all 4 items:
"Company assets returned", "System access revoked", "Final settlement
processed", "Exit interview completed".
Expect: Each checkbox applies without error; once all 4 are checked,
"Mark complete" becomes enabled.

**4.3 — Finalize and confirm employee status**
Steps: Click "Mark complete". Then check that employee's profile
(`/employees/[id]`) or the Employee Directory.
Expect: Toast confirms completion; the employee's status shows as
resigned/inactive (not still "active").

**4.4 — Employee sees their own read-only checklist**
Steps: If you have login access to the offboarded employee's account, log
in as them and check `/offboarding`.
Expect: They see the same 4-item exit checklist as read-only (icons, not
clickable checkboxes) — skip this case with a note if you don't have
their credentials.

---

## Suite 5 — Loans → Payroll Deduction

*(There is no employee-facing "request a loan" flow — loans are created
directly by HR/admin. Don't look for a request button on the employee
side; that's expected, not a bug.)*

**5.1 — Create a loan for a test employee**
Steps: As `hr`/`company_admin`, go to Payroll → Loans (`/payroll/loans`).
Click "New loan". Pick an employee with an active salary structure
(reuse one from earlier testing). Type "Loan", Principal amount `600`,
Installments `3`, First installment due date = the 1st of next month.
Submit.
Expect: Toast "Loan created"; the preview line before submitting showed
"≈200.00 per month × 3 installments" (600 / 3) — confirm that math was
right in hindsight from the created loan's installment list.

**5.2 — Installments start as Pending**
Steps: Click into the loan you just created.
Expect: 3 installments listed, each status "Pending", due dates one month
apart starting from what you entered.

**5.3 — Installment deducts only at Finalize, not at draft/recompute**
Steps: Create a new payroll run (Payroll → Runs → Create) for the same
month as the loan's first installment due date, for this same employee.
Open the generated payslip.
Expect: The loan installment appears as a deduction line (labeled with the
loan type, e.g. "Loan (deduction)") in the **draft** payslip already, but
back on the loan's own installment list (`/payroll/loans` → click the
loan), that installment should still show "Pending", not yet "Deducted".

**5.4 — Finalize locks the installment as deducted**
Steps: Finalize that pay run. Go back to the loan's installment list.
Expect: The corresponding installment now shows "Deducted", not
"Pending".

---

## Suite 6 — Document Upload & Download

**6.1 — HR uploads a document to an employee's file**
Steps: As `hr`/`company_admin`, go to an employee's profile
(`/employees/[id]`), "Documents" tab. Click "Upload document". Fill in a
name, pick a document type, choose a small test file (any PDF or image
under 10MB), set Visibility to "Visible to employee". Submit.
Expect: Toast "Document uploaded"; row appears in the table.

**6.2 — Employee can see and download it**
Steps: Log in as that employee. Go to `/documents`.
Expect: The uploaded document appears in the list (since it was set
"Visible to employee"). Click the download icon.
Expect: A signed URL opens in a new tab and the file is viewable/
downloadable — not a broken link or permission error.

**6.3 — "HR only" visibility is actually hidden from the employee**
Steps: As `hr`/`company_admin`, upload a second document to the same
employee, this time with Visibility "HR only". Log back in as the
employee, check `/documents` again.
Expect: Only the first (visible) document shows — the "HR only" one must
NOT appear in the employee's own document list. This is a real access-
control check, not just a UI nicety — flag as high severity if it fails.

**6.4 — Oversized file is rejected**
Steps: As `hr`/`company_admin`, try uploading a file larger than 10MB to
the Documents tab (or the company-wide `/company/document-library`).
Expect: A clear error message about the file size — not a silent failure,
not an unhandled crash.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected. Flag Suite 6.3
(document visibility) as **high severity** if it fails — that's an access-
control gap, not a cosmetic bug. Flag Suite 1 failures as **regressions**
specifically, since those were previously confirmed fixed.
