# HR Management System — Browser QA Test Script 10 (Regression: Super-Admin Companies + New Feature: Payroll Cutoff Day)

Hand this whole file to a Claude agent that has browser/computer-use access.
Suite 1 re-verifies the companies-table audit-trigger crash found in
Script 9 (deactivate/reactivate a company, save its profile), which has
since been fixed. Suites 2–5 cover a brand-new feature that didn't exist
before: a per-company payroll cutoff day, letting HR/admin define their
pay period as something other than a plain calendar month. Follow each
case's "Steps" exactly and compare against "Expect". Note PASS/FAIL for
each, with a one-line note on any FAIL. Don't stop after one failure —
note it and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from Scripts 2–9:

| Role | Email | Password |
|---|---|---|
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `super_admin` | `superadmin@test.com` | `TestPass1234` |

- Company A's payroll cutoff setting currently defaults to "Calendar
  month" — this script has you change it partway through, then reset it
  back to "Calendar month" at the end (Suite 4) so it doesn't affect any
  other test script that assumes calendar-month billing.

---

## Suite 1 — Regression Check (fix made after Script 9)

**1.1 — Deactivate and reactivate a company**
Steps: Log in as `superadmin@test.com`. Go to `/super-admin/companies`.
Click "Deactivate" on any company (Acme Corp A is fine, or create a fresh
throwaway one first if you'd rather not touch it). Reload the page.
Expect: No error toast. Status badge genuinely shows "Inactive" after
reload — not silently reverted back to "Active". Click "Activate" and
confirm it flips back correctly too.

**1.2 — Edit and save a company's profile**
Steps: Click into a company's detail page from that same list. Change a
field (e.g. Contact Email). Click "Save changes". Reload the page.
Expect: No error toast (specifically, no "record has no field
company_id" style error). The field's new value is genuinely still
there after reload.

---

## Suite 2 — Payroll Settings Page

**2.1 — Find the new settings page**
Steps: Log in as `hr.compa@test.com` or `admin.compa@test.com`. Go to
`/company/settings`. Look under the Payroll section.
Expect: A "Payroll Settings" entry is visible and links to
`/company/payroll-settings`.

**2.2 — Default state is Calendar month**
Steps: Open `/company/payroll-settings`.
Expect: "Pay period" is set to "Calendar month (1st – last day)" by
default, and the preview below shows the current actual calendar month
(e.g. "Sep 1 – Sep 30, 2026").

**2.3 — Switching to a custom cutoff shows a live preview**
Steps: Change "Pay period" to "Custom cutoff day". Enter `7` as the
cutoff day.
Expect: The preview updates immediately (no save needed to see it) to
show a range like "Aug 8 – Sep 7, 2026" — spanning the end of the
previous month into the 7th of the current one, not just "September".

**2.4 — Save persists across reload**
Steps: Click "Save changes". Reload the page.
Expect: Toast confirms "Payroll settings saved". After reload, "Custom
cutoff day" with value `7` is still selected — not reverted to Calendar
month.

**2.5 — Out-of-range cutoff day is rejected client-side**
Steps: Try to type `0` or a value over `31` into the cutoff day field.
Expect: The input doesn't accept it (clamps back to the 1–31 range) —
no way to submit an invalid day.

---

## Suite 3 — Creating a Pay Run With a Custom Cutoff

*(Continue with the cutoff day set to 7 from Suite 2.)*

**3.1 — New Pay Run dialog shows the resolved period**
Steps: As `hr`/`company_admin`, go to `/payroll/runs`, click "New pay
run". Pick the current month and year.
Expect: A line appears below the month/year selects saying something
like "This pay run will cover: Aug 8 – Sep 7, 2026" — matching exactly
what the settings page previewed.

**3.2 — Changing the month updates the preview**
Steps: Change the month dropdown to the next month over.
Expect: The preview line updates accordingly (e.g. now "Sep 8 – Oct 7,
2026") without needing to resubmit anything.

**3.3 — Creating the run stores the real cutoff-based dates**
Steps: Submit "Run payroll" for whichever month you previewed.
Expect: Succeeds; the new run appears in the `/payroll/runs` list, and
its period label shows the actual date range (e.g. "Aug 8 – Sep 7,
2026") — NOT just "September 2026", since that would be misleading for a
period that doesn't align with the calendar month.

**3.4 — Detail page shows the same real range**
Steps: Click into that new pay run.
Expect: The header shows the same date-range label as the list, not a
plain month name.

**3.5 — Payroll math still works correctly for the custom period**
Steps: Open one employee's payslip from this run.
Expect: Gross earnings, deductions, and net pay are all internally
consistent (net = gross − deductions), same as any other pay run — the
custom period length shouldn't break the underlying calculation.

---

## Suite 4 — Reverting and Confirming No Retroactive Changes

**4.1 — Existing calendar-month runs keep their old label**
Steps: Look at a pay run created *before* Suite 2 (back when Company A
was still on Calendar month) in the `/payroll/runs` list.
Expect: It still shows a plain "Month Year" label (e.g. "September
2026") — changing the company's payroll setting later must NOT
retroactively relabel a run that was genuinely a full calendar month.

**4.2 — Revert Company A back to Calendar month**
Steps: Go to `/company/payroll-settings`, switch back to "Calendar month
(1st – last day)", save.
Expect: Saves successfully; preview reverts to showing a plain full-month
range.

**4.3 — New runs after reverting go back to calendar-month bounds**
Steps: Go to `/payroll/runs`, click "New pay run" again, pick a month
that doesn't already have a run.
Expect: No period-preview line appears this time (calendar month doesn't
need one), and creating it produces a run spanning the 1st through the
last day of that month.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and the exact dates or numbers seen vs. expected. Flag Suite 4.1
as **high severity** if it fails — a setting change retroactively
altering historical pay run data (not just its label, but implying the
underlying dates changed too) would be a real data-integrity problem, not
cosmetic.
