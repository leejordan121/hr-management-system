-- ============================================================================
-- Module 8b: Attendance Policy
-- HR configures a company-wide default policy (shift_id null) plus optional
-- per-shift overrides for late-arrival deductions and the half-day
-- threshold that overrides them. Read-time only -- no cron computes or
-- caches derived state anywhere in this app; run-payroll.ts and the
-- attendance policy engine (src/lib/attendance/policy-engine.ts) both
-- derive late-minutes/deduction amounts live from this table plus
-- attendance rows.
-- ============================================================================

create table public.attendance_policies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- null = the company-wide default; a non-null value overrides it for
  -- that one shift (resolveAttendancePolicy(), src/lib/types/attendance-policy.ts).
  shift_id uuid references public.shifts (id) on delete cascade,
  late_deduction_enabled boolean not null default false,
  late_deduction_type text check (late_deduction_type in ('fixed', 'per_minute', 'percentage_of_daily', 'salary_proportional')),
  late_deduction_amount numeric(10, 2),
  max_daily_deduction numeric(10, 2),
  max_monthly_deduction numeric(10, 2),
  half_day_enabled boolean not null default false,
  half_day_threshold_minutes int,
  absent_threshold_minutes int,
  early_checkout_enabled boolean not null default false,
  early_checkout_grace_minutes int,
  early_checkout_deduction_enabled boolean not null default false,
  overtime_enabled boolean not null default false,
  overtime_min_minutes int,
  overtime_rate_multiplier numeric(4, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, shift_id)
);

create index attendance_policies_company_id_idx on public.attendance_policies (company_id);

-- Postgres's plain `unique (company_id, shift_id)` above never fires for
-- two default rows (shift_id null): a unique constraint treats every NULL
-- as distinct from every other NULL, so it only actually constrains the
-- per-shift override rows. A partial unique index is required to enforce
-- "at most one company-wide default" as well.
create unique index attendance_policies_one_default_idx
  on public.attendance_policies (company_id)
  where shift_id is null;

create trigger set_updated_at before update on public.attendance_policies
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS -- same shape as every other company-settings table (e.g. shifts,
-- 0009): super_admin full access, any company member can view (the
-- resolved policy governs what an employee's own late check-in costs
-- them, so it isn't HR-only information), admin_hr manages.
-- ----------------------------------------------------------------------------
alter table public.attendance_policies enable row level security;

create policy "super_admin_full_access_attendance_policies"
  on public.attendance_policies for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_attendance_policies"
  on public.attendance_policies for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_attendance_policies"
  on public.attendance_policies for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_attendance_policies"
  on public.attendance_policies for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_attendance_policies"
  on public.attendance_policies for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());
