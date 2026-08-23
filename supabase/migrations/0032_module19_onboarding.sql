-- ============================================================================
-- Module 19: Onboarding
-- The mirror-image counterpart to Offboarding (0019_module20_offboarding.sql)
-- -- same "checklist jsonb of manual booleans" shape, since two of the ten
-- spec items (equipment, policy acknowledgement) reference modules that
-- don't exist yet either (Employee Assets = Module 21, Company Policies =
-- Module 24), exactly like Offboarding's own checklist already has manual
-- items with no backing module (assets_returned, with Module 21 unbuilt).
--
-- Unlike Offboarding, there is no employee/manager self-service side at
-- all -- created automatically the moment someone actually joins a company
-- (the after-update transition on profiles.company_id from null to
-- non-null, fired by inviteEmployee's own update), and only admin/hr ever
-- touches it after that.
-- ============================================================================

create type public.onboarding_status as enum ('in_progress', 'completed');

create table public.onboardings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  initiated_by uuid references public.profiles (id) on delete set null,
  status public.onboarding_status not null default 'in_progress',
  checklist jsonb not null default '{
    "account_created": false,
    "email_created": false,
    "department_assigned": false,
    "manager_assigned": false,
    "contract_uploaded": false,
    "documents_collected": false,
    "equipment_assigned": false,
    "orientation_completed": false,
    "policy_acknowledged": false,
    "hr_forms_completed": false
  }'::jsonb,
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index onboardings_company_id_idx on public.onboardings (company_id);
create index onboardings_employee_id_idx on public.onboardings (employee_id);

-- One open case per employee, same shape as
-- offboardings_one_open_case_per_employee.
create unique index onboardings_one_open_case_per_employee
  on public.onboardings (employee_id)
  where status = 'in_progress';

create trigger set_updated_at before update on public.onboardings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Auto-creation: fires the moment a profile actually joins a company
-- (company_id transitioning from null to non-null) -- the same transition
-- inviteEmployee's own update produces, and the same moment Module 40's
-- audit trigger already watches for other employment fields. security
-- definer so it can insert regardless of who's running that update
-- (inviteEmployee runs as the service role, which has no auth.uid()).
-- ----------------------------------------------------------------------------
create or replace function public.create_onboarding_on_hire()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.onboardings (company_id, employee_id, initiated_by)
  values (new.company_id, new.id, auth.uid())
  on conflict do nothing;

  return new;
end;
$$;

create trigger create_onboarding_on_hire
  after update on public.profiles
  for each row
  when (old.company_id is null and new.company_id is not null)
  execute function public.create_onboarding_on_hire();

-- ----------------------------------------------------------------------------
-- Guard: only admin/hr/super_admin may ever touch a case, only while it's
-- still in_progress (completed is terminal, same one-way state machine
-- reasoning as pay_runs/offboardings), and completing it requires every
-- checklist item to already be true.
-- ----------------------------------------------------------------------------
create or replace function public.guard_onboarding_updates()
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

  if actor_role not in ('company_admin', 'hr', 'super_admin') then
    raise exception 'You do not have permission to update this onboarding case.';
  end if;

  if old.status = 'completed' then
    raise exception 'This onboarding case is already completed.';
  end if;

  if new.status = 'completed' and old.status is distinct from 'completed' then
    if not (
      coalesce((new.checklist->>'account_created')::boolean, false)
      and coalesce((new.checklist->>'email_created')::boolean, false)
      and coalesce((new.checklist->>'department_assigned')::boolean, false)
      and coalesce((new.checklist->>'manager_assigned')::boolean, false)
      and coalesce((new.checklist->>'contract_uploaded')::boolean, false)
      and coalesce((new.checklist->>'documents_collected')::boolean, false)
      and coalesce((new.checklist->>'equipment_assigned')::boolean, false)
      and coalesce((new.checklist->>'orientation_completed')::boolean, false)
      and coalesce((new.checklist->>'policy_acknowledged')::boolean, false)
      and coalesce((new.checklist->>'hr_forms_completed')::boolean, false)
    ) then
      raise exception 'All onboarding checklist items must be completed before closing this case.';
    end if;
  end if;

  return new;
end;
$$;

create trigger guard_onboarding_updates
  before update on public.onboardings
  for each row execute function public.guard_onboarding_updates();

-- ----------------------------------------------------------------------------
-- RLS -- admin/hr only, no employee/manager visibility at all (unlike
-- Offboarding, the new hire isn't a party to their own onboarding case
-- here; the spec only says "HR can track... progress").
-- ----------------------------------------------------------------------------
alter table public.onboardings enable row level security;

create policy "super_admin_full_access_onboardings"
  on public.onboardings for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_onboardings"
  on public.onboardings for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());
