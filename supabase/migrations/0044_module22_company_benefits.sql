-- ============================================================================
-- Module 22: Company Benefits
-- benefit_plans is the company's catalog (HR/admin managed, same shape as
-- Company Policies/Assets); benefit_enrollments is each employee's own
-- coverage record against that catalog, self-service like Policies'
-- acknowledgments but with a real lifecycle (enrolled/waived/terminated)
-- instead of a one-shot acknowledgment. Unlike Employee Requests, enrolling
-- or waiving coverage isn't a decision that needs anyone else's approval, so
-- this stays self-contained rather than going through the Approval Engine --
-- same call as Helpdesk (Module 28) and Assets (Module 21).
--
-- "Never destroy history": benefit_enrollments.plan_id is on delete
-- restrict (an enrollment record must outlive an edit to the plan catalog),
-- and there is deliberately no delete policy on benefit_enrollments at all
-- for anyone but super_admin -- terminating is the only way to end coverage,
-- same principle as policy_acknowledgments never being deletable.
-- ============================================================================

create type public.benefit_plan_type as enum ('health', 'dental', 'vision', 'life', 'retirement', 'other');
create type public.benefit_plan_status as enum ('active', 'inactive');
create type public.benefit_enrollment_status as enum ('enrolled', 'waived', 'terminated');
create type public.benefit_coverage_level as enum ('individual', 'family');

create table public.benefit_plans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  type public.benefit_plan_type not null,
  provider text,
  description text,
  employee_cost numeric(10, 2) not null default 0,
  employer_cost numeric(10, 2) not null default 0,
  status public.benefit_plan_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.benefit_enrollments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.benefit_plans (id) on delete restrict,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  status public.benefit_enrollment_status not null default 'enrolled',
  coverage_level public.benefit_coverage_level not null default 'individual',
  enrolled_date date not null default current_date,
  terminated_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One active enrollment per employee per plan -- waived/terminated rows
-- stay around as history and don't block a fresh enrolled row.
create unique index benefit_enrollments_one_active_per_plan
  on public.benefit_enrollments (plan_id, employee_id)
  where status = 'enrolled';

create index benefit_plans_company_id_idx on public.benefit_plans (company_id);
create index benefit_enrollments_plan_id_idx on public.benefit_enrollments (plan_id);
create index benefit_enrollments_employee_id_idx on public.benefit_enrollments (employee_id);

create trigger set_updated_at before update on public.benefit_plans
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.benefit_enrollments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard, same class of problem as guard_ticket_updates: RLS row
-- policies gate which enrollment rows an employee can touch, not which
-- columns or transitions. An employee may only toggle their own row's
-- status/coverage_level, and only while it isn't already terminated --
-- once terminated it's closed history, same as a reviewed time entry.
-- ----------------------------------------------------------------------------
create or replace function public.guard_benefit_enrollment_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  if auth.role() = 'service_role' then
    if new.status = 'terminated' and old.status is distinct from 'terminated' then
      new.terminated_date := coalesce(new.terminated_date, current_date);
    elsif new.status is distinct from 'terminated' then
      new.terminated_date := null;
    end if;
    return new;
  end if;

  select role into actor_role from public.profiles where id = auth.uid();

  if actor_role not in ('company_admin', 'hr', 'super_admin') then
    if new.employee_id <> auth.uid() then
      raise exception 'You do not have permission to update this enrollment.';
    end if;
    if old.status = 'terminated' then
      raise exception 'You cannot edit a terminated enrollment.';
    end if;
    if new.employee_id is distinct from old.employee_id
      or new.plan_id is distinct from old.plan_id
      or new.enrolled_date is distinct from old.enrolled_date
    then
      raise exception 'You cannot change the plan or employee on an enrollment.';
    end if;
  end if;

  if new.status = 'terminated' and old.status is distinct from 'terminated' then
    new.terminated_date := coalesce(new.terminated_date, current_date);
  elsif new.status is distinct from 'terminated' then
    new.terminated_date := null;
  end if;

  return new;
end;
$$;

create trigger guard_benefit_enrollment_updates
  before update on public.benefit_enrollments
  for each row execute function public.guard_benefit_enrollment_updates();

-- ----------------------------------------------------------------------------
-- RLS: benefit_plans
-- ----------------------------------------------------------------------------
alter table public.benefit_plans enable row level security;

create policy "super_admin_full_access_benefit_plans"
  on public.benefit_plans for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_benefit_plans"
  on public.benefit_plans for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_active_benefit_plans"
  on public.benefit_plans for select
  using (company_id = public.current_company_id() and status = 'active');

-- ----------------------------------------------------------------------------
-- RLS: benefit_enrollments
-- ----------------------------------------------------------------------------
alter table public.benefit_enrollments enable row level security;

create policy "super_admin_full_access_benefit_enrollments"
  on public.benefit_enrollments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Deliberately select/insert/update only, no delete -- see header note.
create policy "admin_hr_view_benefit_enrollments"
  on public.benefit_enrollments for select
  using (
    exists (
      select 1 from public.benefit_plans
      where id = benefit_enrollments.plan_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "admin_hr_insert_benefit_enrollments"
  on public.benefit_enrollments for insert
  with check (
    exists (
      select 1 from public.benefit_plans
      where id = benefit_enrollments.plan_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "admin_hr_update_benefit_enrollments"
  on public.benefit_enrollments for update
  using (
    exists (
      select 1 from public.benefit_plans
      where id = benefit_enrollments.plan_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  )
  with check (
    exists (
      select 1 from public.benefit_plans
      where id = benefit_enrollments.plan_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "employees_view_own_benefit_enrollments"
  on public.benefit_enrollments for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_benefit_enrollment"
  on public.benefit_enrollments for insert
  with check (
    employee_id = auth.uid()
    and exists (
      select 1 from public.benefit_plans
      where id = benefit_enrollments.plan_id
        and company_id = public.current_company_id()
        and status = 'active'
    )
  );

create policy "employees_update_own_benefit_enrollment"
  on public.benefit_enrollments for update
  using (employee_id = auth.uid())
  with check (employee_id = auth.uid());
