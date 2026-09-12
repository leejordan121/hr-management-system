# HR Management System — Browser QA Test Script 14 (New: Module 41 Authentication & Security Hardening)

Hand this whole file to a Claude agent that has browser/computer-use access.
This script is entirely new ground: Module 41 (2FA, login history, sign-out
of other sessions, account lockout warnings, forgot/reset password, email
confirmation, password policy) was built earlier in this project but has
never been exercised by a browser QA script before. Follow each case's
"Steps" exactly and compare against "Expect". Note PASS/FAIL for each, with
a one-line note on any FAIL. Don't stop after one failure — note it and
keep going.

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

- **Important — do not break these shared accounts for future scripts.**
  Suite 3 has you enroll 2FA on `employee.compa@test.com`. You MUST disable
  it again at the end of Suite 3 (step 3.8) so this account logs in
  normally (no MFA prompt) for every script after this one. If you get
  interrupted partway through Suite 3 and can't finish, say so explicitly
  in your report so this can be manually cleaned up.
- **Environment constraint — no email access.** This app sends real email
  (confirmation links, password-reset links) via Supabase Auth, and you do
  not have access to that inbox. Suites 1, 2, and 5 are scoped to only what
  can be verified from the UI without ever reading the actual email —
  don't attempt to fabricate or guess a confirmation/reset link.
- **Suite 3 (2FA) needs a TOTP code.** If your environment gives you code
  execution alongside the browser (not just clicking/typing), compute the
  6-digit code yourself from the base32 secret shown on screen using the
  standard TOTP algorithm (RFC 6238: HMAC-SHA1, 30-second step, 6 digits,
  the current Unix time). If you have no code execution available at all,
  skip Suite 3 entirely and report it as "not executable in this
  environment" rather than guessing at a code.

---

## Suite 1 — Password Policy on Signup

**1.1 — Too-short password is rejected**
Steps: Go to `/signup`. Fill in Company name, Your name, a fresh email
(e.g. `qa.security.co@test.com`), and password `short1` (6 chars). Try to
submit.
Expect: A validation error appears without a network round-trip (e.g.
"Password must be at least 10 characters") — the old 8-character minimum
no longer applies.

**1.2 — Letters-only password is rejected**
Steps: Same form, change password to `abcdefghij` (10 letters, no digit).
Try to submit.
Expect: Validation error about needing at least one number.

**1.3 — Digits-only password is rejected**
Steps: Change password to `1234567890` (10 digits, no letter).
Expect: Validation error about needing at least one letter.

**1.4 — Compliant password succeeds and does NOT auto-login**
Steps: Change password to something like `Qa2026Secure!` (or similar, 10+
chars, has a letter and a number). Submit.
Expect: You land on a "check your email" page (`/signup/check-email`)
showing the email address you signed up with — NOT dropped straight into
the app dashboard. This is a deliberate change: signup used to
auto-confirm and auto-login; now it requires email confirmation first.

---

## Suite 2 — Check-Email Page & Unconfirmed Login

**2.1 — Resend button works and has a cooldown**
Steps: On `/signup/check-email`, click "Resend".
Expect: Toast confirming it was resent; the button becomes disabled
(shows a "sending"/cooldown state) for roughly 30 seconds before it's
clickable again.

**2.2 — Logging in before confirming shows a distinct message**
Steps: Go to `/login`. Try signing in with the email/password from Suite
1.4 (the account you just created, still unconfirmed).
Expect: An error message specifically about confirming your email first
(e.g. "Please confirm your email before signing in") — NOT the generic
"Invalid email or password" message. Try only once here (don't repeat —
each attempt counts toward that account's lockout counter).

---

## Suite 3 — Two-Factor Authentication (on `employee.compa@test.com`)

**3.1 — Enroll TOTP 2FA**
Steps: Log in as `employee.compa@test.com`. Go to `/profile` → "Manage
Security" (or navigate directly to `/profile/security`). Under
"Two-factor authentication", click "Enable 2FA" (or similarly worded).
Expect: A QR code image and a plain-text secret both appear, plus a
6-digit code input to confirm enrollment.

**3.2 — Wrong code is rejected**
Steps: Enter an obviously wrong 6-digit code (e.g. `000000`) and confirm.
Expect: An "invalid code" error; 2FA is NOT marked enabled yet.

**3.3 — Correct code completes enrollment**
Steps: Compute the real TOTP code from the secret shown in 3.1 and submit
it (if you couldn't compute a code per the Setup note, skip to Suite 4 and
report Suite 3 as not executable).
Expect: Toast confirming 2FA is now enabled; the page now shows an
"enabled" state with an option to disable, instead of the enroll form.

**3.4 — Logging out and back in now requires the code**
Steps: Sign out. Sign back in as `employee.compa@test.com` with the
correct password.
Expect: Instead of landing in the app, you're prompted for a 6-digit
code (password alone is no longer sufficient).

**3.5 — Skipping the code by navigating directly is blocked**
Steps: While still sitting at that code prompt (don't submit yet), try
navigating directly to another URL in the app, e.g. `/employees` or `/`.
Expect: You're redirected back to the MFA challenge, not let into the
app — confirms this is enforced at the route level, not just a UI step
you could bypass by typing a different URL.

**3.6 — A wrong code at login is rejected without locking you out
immediately**
Steps: At the code prompt, enter a wrong 6-digit code once.
Expect: "Invalid code" error, code prompt remains, you can try again.

**3.7 — Correct code logs you in**
Steps: Compute and submit the real current TOTP code.
Expect: You're signed in normally and land in the app.

**3.8 — Login history reflects everything above, then disable 2FA**
Steps: Go back to `/profile/security`. Check the login history table.
Then click "Disable 2FA" (or similarly worded), enter the account's
current password (`TestPass1234`) to confirm, and complete the disable.
Expect: The history table shows multiple rows from this suite — at least
one failed row (the wrong code from 3.6, reason something like "MFA
failed") and successful rows, each with a device/browser and
timestamp. After disabling, the page shows the "not enabled" state again.
**This step is required cleanup — do not skip it.**

**3.9 — Confirm 2FA is actually gone**
Steps: Sign out, sign back in as `employee.compa@test.com` with just the
password.
Expect: You land straight in the app — no code prompt. If a code prompt
still appears here, the disable in 3.8 didn't fully take effect — flag
this as high severity (see Reporting back) since it would break every
future test script that logs in as this account.

---

## Suite 4 — Sign Out of Other Sessions

**4.1 — Two sessions, one sign-out**
Steps: Open two separate browser contexts/profiles (or two windows with
separate cookie storage) and log in as `employee.compa@test.com` with the
password in both. Confirm both can browse the app normally. In session A,
go to `/profile/security` and click "Sign out other sessions" (or
similarly worded).
Expect: A success toast in session A. Session A stays logged in.

**4.2 — Session B is actually invalidated**
Steps: Back in session B, try navigating to a new page (e.g. click any
nav link).
Expect: Session B is now signed out / redirected to `/login` — confirming
this was a real action, not just a local UI message in session A.

---

## Suite 5 — Forgot Password / Reset Password

**5.1 — Forgot-password shows the same generic message regardless of
whether the email exists**
Steps: Go to `/login`, click "Forgot password?" (lands on
`/forgot-password`). Submit the form once with
`employee.compa@test.com` (a real account) and once with
`definitely-not-a-real-account-xyz@test.com` (made up).
Expect: Both show the exact same generic "if that email exists, we've
sent a link" style message — no difference in wording, timing, or
behavior that would let someone tell which emails are registered.

**5.2 — Reset-password page doesn't crash without a valid reset session**
Steps: While signed out (no password-reset link ever clicked), navigate
directly to `/reset-password`. Try entering a new compliant password
(e.g. `NewPass2026!`) and submitting.
Expect: Some clear, user-readable error is shown (e.g. about the session
being invalid/expired) — not a blank white-screen crash or a raw
technical-looking string. Note the exact error text either way; if it
looks like a raw API error rather than friendly copy, flag it as a
low-severity copy issue rather than a failure.

---

## Suite 6 — Regression: Accounts Without 2FA Are Unaffected

**6.1 — Normal login still works for everyone else**
Steps: Log in as `admin.compa@test.com`, then `hr.compa@test.com`, then
`manager.compa@test.com`, each with just their password.
Expect: All three log in normally with no MFA prompt at any point (none
of them have 2FA enrolled). This is the most important regression check
in this script — a bug here would mean the MFA gate misfires for
everyone, not just enrolled users.

**6.2 — Existing login-lockout warning still works (quick spot check,
not full re-test)**
Steps: On the login form, enter `manager.compa@test.com` with one
deliberately wrong password.
Expect: An "invalid email or password" error that also mentions attempts
remaining (e.g. "4 attempts remaining") — confirms the attempts-remaining
feature from a previous script is still wired up. Don't repeat this
enough times to actually lock the account out.

---

## Reporting back

Summarize as a table: Suite | Pass count | Fail count | notes. For every
FAIL, give exact reproduction detail — the role/account used, the exact
page/button, and what you saw instead of what was expected.

Flag as **high severity**:
- Suite 3.5 failing (i.e. a user can reach app pages by typing a URL
  directly while an MFA code is still outstanding) — that's a real
  authentication bypass.
- Suite 3.9 failing (2FA still required after being disabled) — flag this
  loudly, since it blocks every subsequent script from using this
  account.
- Suite 6.1 failing for any of the three no-2FA accounts — that would mean
  the MFA gate is misfiring for accounts that never enrolled.
- Suite 4.2 failing (the other session is NOT actually signed out) — same
  "looks like it worked but didn't" concern as the approvals inbox in a
  previous script.

Everything else (copy wording, exact cooldown timing, exact error string
in 5.2) is normal severity — note it, don't block on it.
