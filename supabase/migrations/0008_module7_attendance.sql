-- ============================================================================
-- Module 7: Attendance Management
-- Self-service check-in/check-out + breaks, plus an HR/admin team view for
-- manual entry and corrections. Late-minutes/overtime precision is deferred
-- to Module 8 (Working Hours & Shifts) — computing "late" against a made-up
-- single company-wide shift now would just need reworking once real
-- per-employee shifts exist, so total_hours is tracked but lateness isn't.
-- ============================================================================

create type public.attendance_status as enum (
  'present',
  'absent',
  'late',
  'half_day',
  'holiday',
  'weekend',
  'leave',
  'work_from_home',
  'business_trip'
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  break_start timestamptz,
  break_end timestamptz,
  status public.attendance_status not null default 'present',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, date)
);

create index attendance_company_id_idx on public.attendance (company_id);
create index attendance_employee_id_idx on public.attendance (employee_id);
create index attendance_date_idx on public.attendance (date);

create trigger set_updated_at before update on public.attendance
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard for self-service edits — same pattern as
-- guard_profile_updates (Module 1 fix): a plain employee editing their own
-- attendance row can only touch check_out/break_start/break_end/notes, never
-- status/check_in/date/employee_id/company_id. Otherwise nothing stops
-- someone from directly calling the API and marking themselves "present" at
-- 9am when they never checked in, or backdating a row.
-- ----------------------------------------------------------------------------
create or replace function public.guard_attendance_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  select role into actor_role from public.profiles where id = auth.uid();

  if actor_role in ('company_admin', 'hr') or actor_role = 'super_admin' then
    return new;
  end if;

  if new.employee_id = auth.uid() then
    if new.employee_id is distinct from old.employee_id
      or new.company_id is distinct from old.company_id
      or new.date is distinct from old.date
      or new.check_in is distinct from old.check_in
      or new.status is distinct from old.status
    then
      raise exception 'You can only update your own check-out, break times, and notes.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this attendance record.';
end;
$$;

create trigger guard_attendance_updates
  before update on public.attendance
  for each row execute function public.guard_attendance_updates();

alter table public.attendance enable row level security;

create policy "employees_view_own_attendance"
  on public.attendance for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_attendance"
  on public.attendance for select
  using (
    exists (
      select 1 from public.profiles
      where id = attendance.employee_id and manager_id = auth.uid()
    )
  );

create policy "admin_hr_full_access_attendance"
  on public.attendance for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_insert_own_attendance"
  on public.attendance for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and date = current_date
  );

create policy "employees_update_own_today_attendance"
  on public.attendance for update
  using (employee_id = auth.uid() and date = current_date)
  with check (employee_id = auth.uid() and date = current_date);

create policy "super_admin_full_access_attendance"
  on public.attendance for all
  using (public.is_super_admin())
  with check (public.is_super_admin());
