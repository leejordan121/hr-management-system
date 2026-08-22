-- ============================================================================
-- Module 32: Time Tracking
-- Distinct from Attendance (Module 7, which is presence/check-in-out): this
-- is "what did you work on and for how long" logging, optionally tagged to a
-- Task (Module 31). Same draft -> submitted -> approved/rejected shape as
-- Expenses, but reviewed by company_admin/hr only -- no manager-of-record
-- tier, matching Payroll's narrower model rather than Leave/Expenses/Tasks'
-- wider one, since this module has no distinct manager-review step in scope.
-- ============================================================================

create type public.time_entry_status as enum ('draft', 'submitted', 'approved', 'rejected');

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  entry_date date not null,
  hours numeric(4, 2) not null check (hours > 0 and hours <= 24),
  description text,
  status public.time_entry_status not null default 'draft',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index time_entries_company_id_idx on public.time_entries (company_id);
create index time_entries_employee_id_idx on public.time_entries (employee_id);
create index time_entries_status_idx on public.time_entries (status);
create index time_entries_task_id_idx on public.time_entries (task_id);

create trigger set_updated_at before update on public.time_entries
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard, same class of problem as guard_expense_updates: RLS
-- row policies gate which rows the owner can touch, not which columns, and
-- the draft/submitted/approved/rejected state machine can't be expressed by
-- row policies at all.
-- ----------------------------------------------------------------------------
create or replace function public.guard_time_entry_updates()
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
    if old.status = 'draft' then
      if new.status not in ('draft', 'submitted') then
        raise exception 'You can only submit a draft time entry, not set another status.';
      end if;
      return new;
    end if;

    if old.status = 'submitted' then
      if new.status <> 'draft'
        or new.task_id is distinct from old.task_id
        or new.entry_date is distinct from old.entry_date
        or new.hours is distinct from old.hours
        or new.description is distinct from old.description
      then
        raise exception 'You can only withdraw a submitted time entry back to draft.';
      end if;
      return new;
    end if;

    raise exception 'You cannot edit this time entry once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this time entry.';
end;
$$;

create trigger guard_time_entry_updates
  before update on public.time_entries
  for each row execute function public.guard_time_entry_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.time_entries enable row level security;

create policy "super_admin_full_access_time_entries"
  on public.time_entries for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_time_entries"
  on public.time_entries for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_time_entries"
  on public.time_entries for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_time_entries"
  on public.time_entries for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
  );

create policy "employees_update_own_draft_or_submitted_time_entries"
  on public.time_entries for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted'))
  with check (employee_id = auth.uid());

create policy "employees_delete_own_draft_time_entries"
  on public.time_entries for delete
  using (employee_id = auth.uid() and status = 'draft');
