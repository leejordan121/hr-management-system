-- ============================================================================
-- Module 20: Offboarding
-- An offboarding case can be opened three ways: an employee submits their own
-- resignation, a manager opens one on behalf of a direct report, or
-- company_admin/hr opens one directly. Whoever isn't already HR needs HR's
-- sign-off -- a case opened by an employee or manager starts in 'requested'
-- and only company_admin/hr can move it to 'active' (approve) or 'rejected'
-- (decline); a case opened by company_admin/hr starts straight at 'active'
-- since there's no one left to approve it. The employee or manager who
-- opened a still-'requested' case can withdraw it themselves. Once 'active',
-- only company_admin/hr can touch it -- ticking off the exit checklist and
-- ultimately closing it out as 'completed', which also flips the employee's
-- employee_status (resigned/terminated/retired) so they drop out of active
-- headcount and future payroll runs (PAYROLL_ELIGIBLE_STATUSES already
-- excludes all three). 'completed' and 'rejected' are terminal -- like
-- pay_runs, this is a one-way state machine enforced by the guard trigger
-- even for company_admin/hr, since undoing an exit after the fact (and after
-- the employee_status flip already happened) would leave things inconsistent.
-- ============================================================================

create type public.offboarding_exit_type as enum ('resignation', 'termination', 'retirement');
create type public.offboarding_status as enum ('requested', 'active', 'completed', 'rejected', 'withdrawn');

create table public.offboardings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  initiated_by uuid not null references public.profiles (id),
  exit_type public.offboarding_exit_type not null,
  status public.offboarding_status not null default 'requested',
  reason text,
  notice_date date,
  last_working_day date not null,
  checklist jsonb not null default '{
    "assets_returned": false,
    "access_revoked": false,
    "final_settlement_processed": false,
    "exit_interview_completed": false
  }'::jsonb,
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  completed_by uuid references public.profiles (id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint offboardings_notice_before_last_day
    check (notice_date is null or last_working_day >= notice_date)
);

create index offboardings_company_id_idx on public.offboardings (company_id);
create index offboardings_employee_id_idx on public.offboardings (employee_id);
create index offboardings_status_idx on public.offboardings (status);

-- Only one open (not yet completed/rejected/withdrawn) case per employee at a time.
create unique index offboardings_one_open_case_per_employee
  on public.offboardings (employee_id)
  where status in ('requested', 'active');

create trigger set_updated_at before update on public.offboardings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard: RLS row policies gate which cases each actor can reach,
-- this gates which columns/transitions are legal once they're in a row.
-- ----------------------------------------------------------------------------
create or replace function public.guard_offboarding_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  is_manager_of_record boolean;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  select role into actor_role from public.profiles where id = auth.uid();

  if actor_role in ('company_admin', 'hr') or actor_role = 'super_admin' then
    if old.status in ('completed', 'rejected', 'withdrawn') then
      raise exception 'This offboarding case is closed and cannot be modified.';
    end if;
    if new.status = 'completed' and old.status is distinct from 'completed' then
      if not (
        coalesce((new.checklist->>'assets_returned')::boolean, false)
        and coalesce((new.checklist->>'access_revoked')::boolean, false)
        and coalesce((new.checklist->>'final_settlement_processed')::boolean, false)
        and coalesce((new.checklist->>'exit_interview_completed')::boolean, false)
      ) then
        raise exception 'All exit checklist items must be completed before closing this case.';
      end if;
    end if;
    return new;
  end if;

  is_manager_of_record := exists (
    select 1 from public.profiles
    where id = old.employee_id and manager_id = auth.uid()
  );

  if (is_manager_of_record or old.employee_id = auth.uid()) and old.initiated_by = auth.uid() then
    if old.status <> 'requested' or new.status <> 'withdrawn' then
      raise exception 'You can only withdraw a request you submitted, before HR reviews it.';
    end if;
    if new.employee_id is distinct from old.employee_id
      or new.exit_type is distinct from old.exit_type
      or new.last_working_day is distinct from old.last_working_day
      or new.reason is distinct from old.reason
      or new.notice_date is distinct from old.notice_date
      or new.checklist is distinct from old.checklist
    then
      raise exception 'You cannot edit this case, only withdraw it.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this offboarding case.';
end;
$$;

create trigger guard_offboarding_updates
  before update on public.offboardings
  for each row execute function public.guard_offboarding_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.offboardings enable row level security;

create policy "super_admin_full_access_offboardings"
  on public.offboardings for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_offboardings"
  on public.offboardings for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_offboardings"
  on public.offboardings for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_offboardings"
  on public.offboardings for select
  using (
    exists (
      select 1 from public.profiles
      where id = offboardings.employee_id and manager_id = auth.uid()
    )
  );

create policy "employees_insert_own_resignation"
  on public.offboardings for insert
  with check (
    company_id = public.current_company_id()
    and employee_id = auth.uid()
    and initiated_by = auth.uid()
    and exit_type = 'resignation'
    and status = 'requested'
  );

create policy "managers_insert_for_reports"
  on public.offboardings for insert
  with check (
    company_id = public.current_company_id()
    and initiated_by = auth.uid()
    and status = 'requested'
    and exists (
      select 1 from public.profiles
      where id = offboardings.employee_id and manager_id = auth.uid()
    )
  );

create policy "requester_withdraw_own_requested_case"
  on public.offboardings for update
  using (initiated_by = auth.uid() and status = 'requested')
  with check (initiated_by = auth.uid());

-- ----------------------------------------------------------------------------
-- Completing a case has to both close it out AND flip the employee's
-- employee_status in the same breath, or a failure between the two steps
-- would leave a 'completed' case pointing at a still-'active' employee (or
-- vice versa). security invoker (the default) keeps this from being a
-- privilege-escalation shortcut: both statements below still run through the
-- caller's own RLS and guard triggers, so a non-admin/hr caller gets rejected
-- by guard_offboarding_updates exactly as if they'd run the UPDATE directly
-- -- this function only buys atomicity, not extra permission.
-- ----------------------------------------------------------------------------
create or replace function public.complete_offboarding(p_offboarding_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_employee_id uuid;
  v_exit_type public.offboarding_exit_type;
  v_final_status public.employee_status;
begin
  select employee_id, exit_type into v_employee_id, v_exit_type
  from public.offboardings
  where id = p_offboarding_id;

  if v_employee_id is null then
    raise exception 'Offboarding case not found.';
  end if;

  v_final_status := case v_exit_type
    when 'resignation' then 'resigned'
    when 'termination' then 'terminated'
    when 'retirement' then 'retired'
  end;

  update public.offboardings
  set status = 'completed', completed_by = auth.uid(), completed_at = now()
  where id = p_offboarding_id;

  update public.profiles
  set employee_status = v_final_status
  where id = v_employee_id;
end;
$$;

grant execute on function public.complete_offboarding(uuid) to authenticated;
