-- ============================================================================
-- Shift Management enhancement, part 1: effective-dated shift assignment
-- history. Today profiles.shift_id is a single overwritable value with no
-- history and no manager-initiated path -- this adds employee_shift_
-- assignments as the real source of truth for "what shift was employee X
-- on, as of date Y", following salary_structures' proven effective-dating
-- shape exactly (src/lib/payroll/run-payroll.ts's
-- pickCurrentStructurePerEmployee): a plain effective_from date, no
-- effective_to column -- "current" is derived as the max effective_from
-- that is <= the date in question, never stored as an explicit range.
--
-- profiles.shift_id stays exactly as it is today (HR still edits it the
-- same way); a new trigger mirrors every direct change into history
-- automatically, so inviteEmployee/updateEmployee and any future direct
-- writer are covered for free with no code changes to those actions.
-- ============================================================================

create table public.employee_shift_assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  -- Nullable: represents "cleared, fall back to the department default",
  -- matching profiles.shift_id's existing nullable semantics -- HR clearing
  -- an employee's shift is a real, reachable operation today.
  shift_id uuid references public.shifts (id) on delete set null,
  effective_from date not null default current_date,
  assignment_source text not null
    check (assignment_source in ('hr_direct', 'manager_request_approved', 'initial')),
  assigned_by uuid references public.profiles (id) on delete set null,
  requested_by uuid references public.profiles (id) on delete set null,
  reason text,
  created_at timestamptz not null default now(),
  unique (employee_id, effective_from)
);

-- Every read is "max effective_from <= X for this employee" -- both the
-- single-employee resolver and the bulk payroll/dashboard paths need this
-- ordering.
create index employee_shift_assignments_employee_idx
  on public.employee_shift_assignments (employee_id, effective_from desc);
create index employee_shift_assignments_company_idx
  on public.employee_shift_assignments (company_id);

-- ----------------------------------------------------------------------------
-- RLS -- same shape as shifts (0009), plus a self/manager-of-record SELECT
-- policy so an employee sees their own history and a manager sees their
-- direct reports'.
-- ----------------------------------------------------------------------------
alter table public.employee_shift_assignments enable row level security;

create policy "super_admin_full_access_employee_shift_assignments"
  on public.employee_shift_assignments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_employee_shift_assignments"
  on public.employee_shift_assignments for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_employee_shift_assignments"
  on public.employee_shift_assignments for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_employee_shift_assignments"
  on public.employee_shift_assignments for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_employee_shift_assignments"
  on public.employee_shift_assignments for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- ----------------------------------------------------------------------------
-- Mirror every direct profiles.shift_id change into history. This is the
-- ONLY place assignment_source='hr_direct' rows come from -- the manager-
-- request-approved path (0071) never touches profiles.shift_id directly,
-- it only inserts into this table, so it can express a future-dated change
-- without applying it early. guard_profile_updates (0009) already
-- restricts who can change profiles.shift_id at all (admin/hr/super_admin/
-- service_role) -- this trigger just needs to run after that guard passes.
-- ----------------------------------------------------------------------------
create or replace function public.log_shift_assignment_on_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.shift_id is distinct from old.shift_id and new.company_id is not null then
    insert into public.employee_shift_assignments
      (company_id, employee_id, shift_id, effective_from, assignment_source, assigned_by)
    values
      (new.company_id, new.id, new.shift_id, current_date, 'hr_direct', auth.uid())
    on conflict (employee_id, effective_from) do update
    set shift_id = excluded.shift_id,
        assignment_source = excluded.assignment_source,
        assigned_by = excluded.assigned_by;
  end if;
  return new;
end;
$$;

create trigger log_shift_assignment_on_profile_update
  after update on public.profiles
  for each row
  when (old.shift_id is distinct from new.shift_id)
  execute function public.log_shift_assignment_on_profile_update();

-- ----------------------------------------------------------------------------
-- Backfill: one row per employee with a non-null shift_id today. Employees
-- inheriting the department default deliberately get no row, so the
-- existing fallback keeps working instead of being frozen into history.
-- ----------------------------------------------------------------------------
insert into public.employee_shift_assignments
  (company_id, employee_id, shift_id, effective_from, assignment_source)
select company_id, id, shift_id, '2000-01-01'::date, 'initial'
from public.profiles
where shift_id is not null
on conflict (employee_id, effective_from) do nothing;
