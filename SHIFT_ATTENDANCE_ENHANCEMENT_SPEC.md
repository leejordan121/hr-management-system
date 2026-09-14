# Shift Management & Attendance Policy — Enhancement Spec

## How to use this document

This is a development brief for a fresh Claude session (or this same one, in
plan mode) to implement. It is **not** a rewrite of the shift/attendance
system — it's additive, grounded in what's already built and working today.
Every "Current state" note below cites the real file/table; every "New"
item is something that genuinely doesn't exist yet. Hand this whole file
to Claude and ask it to enter plan mode against it — the data model here
is a recommendation, not gospel; Claude should verify it against the live
schema before writing migrations.

## What already exists (don't rebuild this)

- **`shifts` table** (`supabase/migrations/0009_module8_working_hours_shifts.sql`):
  `name`, `start_time`, `end_time`, `break_start`/`break_end`, `working_days`,
  `grace_minutes`, `is_active`, scoped to `company_id`. HR can already create
  **any number of arbitrarily-named shifts with any timing** — "Morning",
  "Extended Day", "Custom Shift A", whatever. The requirement that shift
  types not be hard-coded to Morning/Evening/Night is **already satisfied**.
- **Shift assignment**: `profiles.shift_id` (nullable FK), with a fallback to
  `departments.default_shift_id` if unset — resolved by
  `getEffectiveShift()` in `src/lib/shifts/effective-shift.ts`. HR/admin-only
  today (`src/app/(app)/company/shifts/actions.ts`); no manager path exists.
  **No history** — changing it just overwrites the one value.
- **Attendance** (`supabase/migrations/0008_module7_attendance.sql`):
  `check_in`/`check_out`/`break_start`/`break_end` (all `timestamptz`, so
  overnight shifts already produce correct durations with zero special
  casing), plus a `status` enum: `present, absent, late, half_day, holiday,
  weekend, leave, work_from_home, business_trip`. Worked minutes are
  computed on read by `computeWorkedMinutes()` (`src/lib/types/attendance.ts`),
  not stored.
- **Lateness**: `isLateCheckIn()` (`src/lib/shifts/effective-shift.ts`)
  compares check-in against `shift.start_time + grace_minutes` in the
  company's timezone, respecting `working_days`. This is the only automatic
  status derivation that exists — `half_day`/`absent` are set manually
  today (team-attendance actions), never computed.
- **Approval workflow engine**: a generic, already-proven engine
  (`approval_chains` / `approval_chain_steps` / `decide_approval()` RPC)
  used by 7 existing modules (leave, expenses, offboarding, time entries,
  profile changes, employee requests, benefit claims), surfaced both on
  each module's own review page and in the consolidated `/approvals` inbox.
  **Reuse this — do not build a second, bespoke approval mechanism** for
  shift-change requests.
- **Payroll** (`src/lib/payroll/calculate.ts`): the only existing deduction
  pathway is Loss of Pay from unpaid leave. It never reads the `attendance`
  table today — late-deduction is entirely new wiring.

## What's genuinely missing (this spec's actual scope)

1. A real, effective-dated shift assignment **history** (not a single
   overwritable value).
2. A **manager-requests, HR-approves** workflow for shift changes.
3. A configurable **attendance policy**: late-arrival salary deduction,
   half-day threshold, absence threshold, early-checkout rules, overtime.
4. Wiring attendance-based deductions into **payroll**.
5. Surfacing the assigned shift on the **employee dashboard** (today it
   only shows on the personal `/attendance` page).
6. A small correctness fix: shift **duration display** math needs to handle
   `end_time < start_time` (overnight) without going negative — the actual
   attendance calculation already handles overnight correctly via
   timestamps, this is purely a UI/duration-label concern.

---

## Module A — Shift Configuration (small extension)

**Current state:** covered above — fully custom shifts already work.

**New:**
- Add `shift_type text` to `shifts` (nullable, values like
  `morning`/`day`/`evening`/`night`/`custom` or free text) — purely a
  label for grouping/badges in the UI. Not a behavioral restriction; HR
  still sets real `start_time`/`end_time` regardless of the label.
- Fix duration display: anywhere the UI computes "shift length" from
  `start_time`/`end_time` for display, handle the overnight case
  (`end_time < start_time` → add 24h before subtracting) so a night shift
  doesn't show a negative or nonsensical duration. Verify this is actually
  broken today before "fixing" it — it may already be fine if duration is
  never displayed, only used for attendance math (which is timestamp-based
  and already correct).
- Deactivating a shift must not affect employees currently assigned to it
  (already true — `is_active` doesn't cascade); just confirm the
  shift-picker in the assignment UI filters new selections to active
  shifts only, while still resolving/displaying an already-assigned
  inactive shift correctly (same pattern already used elsewhere in this
  app for deactivated salary components).

---

## Module B — Attendance Policy (net new)

**Current state:** the only configurable rule today is `shifts.grace_minutes`
(when a check-in counts as late at all). There's no salary-deduction
concept, no half-day/absence threshold, no early-checkout policy.

**Recommended scope for v1** (deliberately simpler than a full
employee → department → branch → shift → company priority cascade — start
company-wide with an optional per-shift override, add finer scoping later
only if actually needed):

New table `attendance_policies`:
- `id`, `company_id`, `shift_id` (nullable — null means the company
  default; a non-null row overrides it for that one shift)
- `late_deduction_enabled boolean`
- `late_deduction_type` enum: `fixed | per_minute | percentage_of_daily | salary_proportional`
- `late_deduction_amount numeric`
- `max_daily_deduction numeric` (nullable = no cap)
- `max_monthly_deduction numeric` (nullable = no cap)
- `half_day_enabled boolean`, `half_day_threshold_minutes int`
- `absent_threshold_minutes int` (arriving later than this with no
  check-in at all by end of day = absent)
- `early_checkout_enabled boolean`, `early_checkout_grace_minutes int`,
  `early_checkout_deduction_enabled boolean` (+ same deduction shape as
  above)
- `overtime_enabled boolean`, `overtime_min_minutes int`,
  `overtime_rate_multiplier numeric`

**Cases to cover:**
- Late tracking on, deduction off → status shows "Late", $0 deducted.
- Late tracking + deduction on, each of the four deduction types, with one
  worked example per type (e.g. per-minute: 20 min late × $2 = $40).
- A late arrival that crosses the half-day threshold → status becomes
  "Half Day", not "Late" (half-day takes precedence).
- No check-in, no approved leave, no holiday, no approved exception → "Absent"
  at end of day.
- **Status priority is a strict hierarchy, never two at once**: Approved
  Leave → Holiday/Weekend → Present → Late → Half Day → Absent. A record
  must never be both "Present" and "Absent".
- Early checkout: on-time within grace, then early with a configurable
  consequence (warning only / deduction / half-day / overtime adjustment —
  pick one enforced behavior per policy, not a menu applied simultaneously).
- Overtime: minimum qualifying duration, configurable rate multiplier,
  optional approval requirement before it counts.
- **Exceptions must not trigger deductions**: work-from-home, business
  trip, approved late arrival/early departure — this already maps cleanly
  onto the *existing* `work_from_home`/`business_trip`/`leave` status
  values, so the policy engine just needs to skip deduction calculation
  for those statuses rather than needing new schema.
- Daily and monthly deduction caps must actually cap the total, not just
  the per-incident amount.

**Payroll integration:** `calculatePayslip` needs a new input — an
attendance-deductions total for the pay period, computed from that
period's `attendance` rows joined against the applicable policy. This is
new wiring alongside the existing Loss-of-Pay-from-unpaid-leave path, not
a replacement for it. If a pay run has already been finalized for a
period, changing attendance/policy afterward must surface an explicit
"this period was already paid, adjustment required" message rather than
silently recalculating — mirrors how this app already refuses to silently
touch a finalized pay run elsewhere.

---

## Module C — Employee Shift Assignment History + Manager Request Workflow

This is the biggest structural change. Current state: `profiles.shift_id`
is a single overwritable value with no history and no manager path.

**New table `employee_shift_assignments`** (the real source of truth going
forward):
- `id`, `employee_id`, `shift_id`, `effective_from date`,
  `effective_to date` (nullable = open-ended/current),
  `assignment_source` (`hr_direct | manager_request_approved | initial`),
  `assigned_by`, `requested_by` (nullable), `reason`, `created_at`
- No overlapping date ranges per employee (enforce via exclusion
  constraint or an app-level check).
- Backfill migration: one initial row per employee from their current
  `profiles.shift_id`, `effective_from` = far in the past,
  `assignment_source='initial'`.
- **Resolve "current shift as of date X" live from this table**
  (`effective_from <= X and (effective_to is null or effective_to >= X)`),
  not from a cached column — this app deliberately avoids cron jobs and
  computes time-based state live everywhere else (e.g. payroll cutoff
  dates, the trial/subscription gate), so a future-dated approved change
  should just naturally "activate" on its date via this query, with no
  scheduled job needed to flip anything. `getEffectiveShift()` gets
  extended to resolve through this table instead of reading
  `profiles.shift_id` directly; keep `profiles.shift_id` only as a
  best-effort denormalized cache for cheap display, always treating the
  history table as authoritative.

**HR direct assignment** (existing capability, extended): the current
HR-assigns-a-shift action keeps working exactly as it does today, but now
also writes an `employee_shift_assignments` row (`assignment_source='hr_direct'`)
instead of only touching `profiles.shift_id`. No approval needed — HR has
always had direct authority.

**Manager request → HR approval** (entirely new, reusing the existing
approval engine):
1. New table `shift_change_requests` holding the actual payload: `id`,
   `employee_id`, `requested_by`, `current_shift_id`, `requested_shift_id`,
   `effective_date`, `reason`, `status`, `reviewed_by`, `reviewed_at`,
   `rejection_reason`, `created_at`.
2. Add `"shift_change"` to the existing `ApprovalSubjectType` union
   (`src/lib/types/approval.ts`) and extend the existing
   `sync_approval_request_on_insert`-style trigger to also cover this new
   table — this gets the request into `/approvals` (the consolidated
   inbox) and each module's own review pattern for free, matching exactly
   how leave/expenses/etc. already work. Do not invent a separate
   status/notification pathway.
3. **A pending request must not change the employee's shift or affect
   attendance at all** — attendance keeps using whatever
   `employee_shift_assignments` says is effective, completely independent
   of any pending request.
4. On HR approval: create the new `employee_shift_assignments` row
   (`assignment_source='manager_request_approved'`); the request's own
   `status` becomes `approved`. On rejection: no assignment row is
   created; employee's shift is untouched; manager gets the rejection
   reason.
5. **Conflict prevention**: only one `pending` request per employee at a
   time (partial unique index on `employee_id where status='pending'`) —
   a second attempt should surface a clear "a pending request already
   exists for this employee" error, not silently queue.
6. A manager can cancel their own **pending** request. Once approved, they
   cannot undo it directly — they submit a new request for the reversal,
   which goes through HR again, same as any other change.
7. Manager permissions, explicit: can request a change for their own
   direct reports only; cannot approve their own request; cannot approve
   another manager's request; cannot edit historical assignments; cannot
   touch attendance policy or deduction rules.

---

## Module D — Attendance Must Resolve the Shift Effective *On That Date*

This is a correctness rule, not a feature, but it's the one most likely to
get silently built wrong, so it's worth stating explicitly for whoever
implements this:

> Attendance calculation for a given date must resolve the shift that was
> **effective on that specific date** from `employee_shift_assignments`
> history — never "whatever the employee's current shift is." A shift
> change effective September 20 must not retroactively change how
> September 15th's attendance is judged, and must not affect attendance
> before it takes effect even if approved weeks earlier.

**Explicitly out of scope for v1** (flag these as possible follow-ups,
don't build them now — they're real payroll-grade features but add a lot
of complexity for marginal near-term value):
- Attendance-policy **versioning** (keeping old policy rules alive for
  attendance dates before a policy change) — v1 can apply whatever policy
  is currently configured to historical recalculations; note this as a
  known limitation rather than silently getting it wrong.
- Automatic **recalculation-with-audit-trail** when a shift's own
  start/end time is edited after the fact (PDF's "before/after" comparison
  with a preserved old calculation). For v1, editing a shift's time only
  affects attendance from that point forward; already-computed past
  attendance rows are not retroactively touched.

---

## Module E — Employee Dashboard Shift Card

**Current state:** the personal `/attendance` page already shows the
employee's current shift via `getEffectiveShift()`
(`src/app/(app)/attendance/page.tsx`). The main dashboard
(`src/app/(app)/page.tsx`) shows nothing shift-related today.

**New:** add a small "My Shift" card to the employee's dashboard view,
reusing the same effective-shift resolution: current shift name + time
range, and — if an approved future-dated assignment exists — an "Upcoming
shift" line with its effective date. A pending (not yet approved) request
must never appear here as if it were active.

---

## Module F — Manager Dashboard Additions

Mostly extends the existing `/attendance/team` page rather than building
something new:
- Add a shift column to the existing team view (employee, current shift,
  today's status).
- A small "Shift Change Requests" widget: counts of pending/approved/
  rejected requests the manager has submitted, linking to their history.

---

## Notifications

Reuse the existing in-app notification system
(`notification_preferences`, the header bell) exactly as other modules
already do — add these as new notification types, not a new delivery
mechanism: manager submits a request → HR notified; HR approves/rejects →
manager notified; approval takes effect → employee notified their shift
changed.

---

## Role Permissions Summary

**HR / company_admin** — full authority: create/edit/deactivate shifts,
assign/change any employee's shift directly (no approval needed for
themselves), configure attendance policy and deduction rules, review and
approve/reject manager requests, view all shift/attendance history and
audit logs.

**Manager** — can view their direct reports' shifts and attendance, and
submit a shift-change request for a direct report. Cannot: assign a shift
directly, approve their own or anyone else's request, edit attendance
policy or deduction rules, modify historical records.

**Employee** — can view their own current and upcoming shift, their own
attendance history, and check in/out. Cannot change their own shift or
attendance policy.

---

## Data Model Summary (net changes only)

- `shifts`: **add** `shift_type text` (nullable).
- **New** `employee_shift_assignments` (history, source of truth for
  "current/effective shift").
- **New** `shift_change_requests` (request payload, feeds the existing
  approval engine via a new `"shift_change"` subject type).
- **New** `attendance_policies` (company-wide default + optional per-shift
  override).
- `attendance`: no schema change required — existing `status` enum and
  `computeWorkedMinutes()` are sufficient. Optionally cache
  `late_minutes`/`computed_deduction` per row for display performance;
  leave that as an implementation detail, not a hard requirement.
- `profiles.shift_id`: kept as a denormalized convenience value, no longer
  the authority once history exists.

## Verification Checklist for Whoever Builds This

- Overnight (crosses-midnight) shift: attendance record lands on the
  correct date, worked-minutes comes out positive and correct, and the
  shift's displayed duration isn't negative.
- A future-dated approved shift change does **not** apply early — the
  employee's dashboard, attendance calculation, and payroll all keep using
  the old shift until the effective date arrives.
- A pending (not yet approved) request has zero effect on attendance or
  the dashboard.
- Submitting a second request while one is already pending for the same
  employee is blocked with a clear message.
- A manager cannot approve their own submitted request, and cannot see or
  act on another manager's request unless it's for their own report.
- Late-arrival crossing into half-day territory shows "Half Day", not
  both "Late" and "Half Day".
- Daily and monthly deduction caps actually cap the running total across
  multiple late days in the period, not just per-incident.
- A pay run already finalized for a period is not silently recalculated
  when attendance or policy changes afterward.
- Editing an existing shift's start/end time does not alter already-computed
  historical attendance for dates before the edit.
