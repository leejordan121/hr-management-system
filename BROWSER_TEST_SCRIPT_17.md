# HR Management System — Browser QA Test Script 17 (New: Module 44 Trial & Subscription Pause)

Hand this whole file to a Claude agent that has browser/computer-use access.
This is the first browser QA pass on the brand-new 10-day trial / pay-or-
pause subscription feature. The backend (database triggers, RLS, the
gating RPC) has already been verified directly against the database —
this script is specifically about the parts that can only be checked in
a real browser: middleware redirects per role, the billing page, the
super-admin override panel, and the data export. Follow each case's
"Steps" exactly and compare against "Expect". Note PASS/FAIL for each,
with a one-line note on any FAIL. Don't stop after one failure — note it
and keep going.

## Setup

- **App URL**: `http://localhost:3000` (fall back to `http://localhost:3003`
  if 3000 doesn't load a "Sign in" page).
- Reuse the same Company A test accounts from prior scripts, plus the
  platform `super_admin` account:

| Role | Email | Password |
|---|---|---|
| `super_admin` | `superadmin@test.com` | `TestPass1234` |
| `company_admin` | `admin.compa@test.com` | `TestPass1234` |
| `hr` | `hr.compa@test.com` | `TestPass1234` |
| `manager` | `manager.compa@test.com` | `TestPass1234` |
| `employee` | `employee.compa@test.com` | `TestPass1234` |

- **Critical — Suite 3 temporarily pauses Company A for real.** You MUST
  complete step 3.8 (restoring it to Active) before finishing, even if
  earlier steps in that suite fail. Every other test script depends on
  these four accounts having normal, unblocked access. If you get
  interrupted partway through Suite 3 and can't finish, say so loudly and
  explicitly in your report.
- Signup currently auto-confirms (a QA convenience flag is on), so Suite 1
  should land you straight in the app with no email step.

---

## Suite 1 — A New Signup Gets a Real Trial

**1.1 — Pricing page links carry the chosen plan through to signup**
Steps: Go to `/pricing`. Click the "Get Started free" button under the
"Starter" plan.
Expect: Lands on `/signup?plan=starter` (check the URL), and the signup
page shows something indicating the Starter plan was picked.

**1.2 — Complete signup**
Steps: Fill in a company name (e.g. "QA Trial Co"), your name, a fresh
email (e.g. `qa.trial.co@test.com`), and a compliant password (10+
chars, a letter and a number, e.g. `QaTrial2026!`). Submit.
Expect: Lands in the app dashboard directly (no email-confirmation step
in this environment).

**1.3 — Billing page shows the real trial state**
Steps: Go to `/billing` (or Settings → Billing & Subscription).
Expect: Shows a "Free trial" badge, "Starter" as the plan, and a message
saying 10 days are left (it was just created). A "Pay with PayPal"
button is visible but disabled/greyed out, with a note that it's coming
soon. An "Export your data" section is also present.

**1.4 — Normal functionality works during an active trial**
Steps: Still as this new company's admin, try something ordinary — e.g.
go to `/company/departments` and create a department.
Expect: Works completely normally — an active trial is full,
unrestricted access.

---

## Suite 2 — Settings Hub Links to Billing

**2.1 — Billing entry appears in Company Settings**
Steps: Go to `/company/settings` (as any admin/hr account).
Expect: A "Billing & Subscription" card/link appears, pointing to
`/billing`.

---

## Suite 3 — Super-Admin Subscription Override & Full Lockout Matrix

*(This suite uses Company A and the QA Trial Co from Suite 1. Do the
steps in order — later steps depend on earlier ones.)*

**3.1 — View the QA Trial Co subscription panel**
Steps: Log in as `superadmin@test.com`. Go to `/super-admin/companies`,
find "QA Trial Co", open its detail page.
Expect: A "Subscription" section shows status "Trialing", plan
"starter", and a trial-end date roughly 10 days out. A note explains
these are manual overrides since PayPal isn't connected yet.

**3.2 — Extend trial**
Steps: Click "Extend trial 10 days".
Expect: Toast confirms it; the trial-end date shown moves further out.

**3.3 — Mark as paid/active**
Steps: Click "Mark as paid / active".
Expect: Status badge changes to "Active".

**3.4 — Pause Company A**
Steps: Now navigate to Company A's own detail page (find it in
`/super-admin/companies` — it'll be whichever company `admin.compa@test.com`
belongs to). In its Subscription section, click "Pause access".
Expect: Toast confirms it; status badge changes to "Paused".

**3.5 — Manager/employee are fully locked out**
Steps: Log in as `manager.compa@test.com`. Try navigating to `/`,
`/attendance`, `/leave/team`, and any other page you like.
Expect: Every single one redirects to a plain "access paused" page with
no data, no navigation, just a message to contact HR/admin and a sign-out
button. Repeat as `employee.compa@test.com` — same result. Try to
check in on My Attendance if you can even reach a check-in control
anywhere — you shouldn't be able to.

**3.6 — HR/admin are limited to the billing page**
Steps: Log in as `hr.compa@test.com`. Try navigating to `/employees`,
`/company/departments`, `/reports`, and anywhere else.
Expect: Every one of those redirects to `/billing` instead. `/billing`
itself loads normally (status now shows "Paused", with messaging about
the trial/access having ended). `/profile/security` should ALSO still
be reachable (don't lock someone out of their own password/2FA
settings). Repeat as `admin.compa@test.com`.

**3.7 — Export still works while paused**
Steps: While still on `/billing` as `hr.compa@test.com`, click
"Export data".
Expect: A file downloads. Open it — it should contain real Company A
records (employee names you recognize, like Alice Admin/Helen HR/Mona
Manager/Eddie Employee), not empty, and not another company's data.

**3.8 — Restore Company A — required, do not skip**
Steps: As `superadmin@test.com`, go back to Company A's detail page,
click "Mark as paid / active".
Expect: Status returns to "Active".

**3.9 — Confirm full restoration**
Steps: Log in as `manager.compa@test.com`, `employee.compa@test.com`,
`hr.compa@test.com`, and `admin.compa@test.com` in turn. Navigate around
normally for each (dashboard, and one module page each).
Expect: All four have completely normal access again — no redirects, no
paused banners, nothing left over from Suite 3.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role used, the exact page/
button, and what you saw instead of what was expected.

Flag as **high severity**:
- Suite 3.5 failing in the direction of a manager/employee retaining ANY
  working functionality while paused (viewing data, checking in,
  submitting anything) — that's the core promise of this feature
  breaking entirely.
- Suite 3.6 failing in the direction of hr/admin reaching pages other
  than `/billing`/`/profile/security` while paused.
- Suite 3.7's export containing another company's data, or being empty
  when Company A clearly has data.
- Suite 3.9 failing for any of the four roles — that would mean Company
  A is stuck paused, which blocks every future test script from working
  at all. If this happens, say so as the very first line of your report.

Everything else (exact wording, exact trial countdown day-count, whether
"QA Trial Co" needs cleanup) is normal severity — note it, don't block
on it. "QA Trial Co" from Suite 1 is disposable test data; it doesn't
need to be restored to any particular state when you're done with it.
