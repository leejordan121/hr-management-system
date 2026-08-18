-- ============================================================================
-- Module 8: Working Hours & Shifts
-- HR creates named shifts (Morning, Night, Weekend, ...) with a start/end
-- time, an optional break window, which weekdays they apply to, and a grace
-- period before a check-in counts as late. Employees can be assigned a shift
-- directly, or inherit their department's default shift.
-- ============================================================================

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  start_time time not null,
  end_time time not null,
  break_start time,
  break_end time,
  -- 0 = Sunday .. 6 = Saturday, matching JS Date#getDay().
  working_days smallint[] not null default '{1,2,3,4,5}',
  grace_minutes smallint not null default 15 check (grace_minutes >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name),
  constraint shifts_break_both_or_neither
    check ((break_start is null) = (break_end is null))
);

create index shifts_company_id_idx on public.shifts (company_id);

alter table public.profiles
  add column shift_id uuid references public.shifts (id) on delete set null;

alter table public.departments
  add column default_shift_id uuid references public.shifts (id) on delete set null;

create index profiles_shift_id_idx on public.profiles (shift_id);
create index departments_default_shift_id_idx on public.departments (default_shift_id);

create trigger set_updated_at before update on public.shifts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.shifts enable row level security;

create policy "super_admin_full_access_shifts"
  on public.shifts for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_shifts"
  on public.shifts for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_shifts"
  on public.shifts for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_shifts"
  on public.shifts for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_shifts"
  on public.shifts for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- ----------------------------------------------------------------------------
-- profiles.shift_id is an employment detail, same class as department_id or
-- employment_type — extend the Module 1 self-update guard (0006) so a plain
-- employee can't self-assign a different shift (e.g. one with a start time
-- that dodges late detection) via a direct API call.
-- ----------------------------------------------------------------------------
create or replace function public.guard_profile_updates()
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

  if new.role = 'super_admin' and actor_role is distinct from 'super_admin' then
    raise exception 'Only a super admin can assign the super_admin role.';
  end if;

  if actor_role = 'super_admin' then
    return new;
  end if;

  if actor_role in ('company_admin', 'hr') and new.id <> auth.uid() then
    return new;
  end if;

  if new.id = auth.uid() then
    if new.role is distinct from old.role
      or new.company_id is distinct from old.company_id
      or new.branch_id is distinct from old.branch_id
      or new.department_id is distinct from old.department_id
      or new.manager_id is distinct from old.manager_id
      or new.shift_id is distinct from old.shift_id
      or new.employment_type is distinct from old.employment_type
      or new.employee_status is distinct from old.employee_status
      or new.employee_number is distinct from old.employee_number
      or new.job_title is distinct from old.job_title
      or new.joining_date is distinct from old.joining_date
      or new.confirmation_date is distinct from old.confirmation_date
      or new.probation_end_date is distinct from old.probation_end_date
      or new.contract_start_date is distinct from old.contract_start_date
      or new.contract_end_date is distinct from old.contract_end_date
      or new.work_location is distinct from old.work_location
      or new.is_active is distinct from old.is_active
    then
      raise exception 'You can only update your own personal information, not employment details.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this profile.';
end;
$$;
