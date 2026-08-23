-- ============================================================================
-- Module 40: Audit Logs
-- A general-purpose activity log for administrative changes, complementary
-- to (not a replacement for) the Approval Workflow Engine's own narrow
-- audit trail (approval_decisions, 0022/0025), which only covers
-- approve/reject decisions on Leave/Expenses/Offboarding/Time Entries/
-- Profile Changes.
--
-- There is no single choke point that every server action passes through
-- (~29 actions.ts files, each with its own local guard + direct
-- supabase.from(...).insert/update/delete call), so this uses one generic
-- security-definer trigger function attached to every instrumented table,
-- branching on TG_TABLE_NAME -- same "one function, many tables" shape as
-- sync_approval_request() (0022) -- so every existing call site is covered
-- with zero action-layer changes, and any future module gets coverage for
-- free by adding one more `when` branch here.
--
-- Scope (deliberately not "log everything", to keep this a meaningful
-- activity feed rather than a firehose):
-- - Full insert/update/delete, whole-row diff: branches, departments,
--   shifts, leave_types, expense_categories, salary_components,
--   announcements, holidays, company_events, approval_chain_steps,
--   salary_structures.
-- - companies: update only (no insert/delete -- company lifecycle is a
--   super-admin/Module 43 concern).
-- - profiles: update only, and only for the exact "employment fields" list
--   already hardcoded in guard_profile_updates() (0009/0025) -- this is
--   deliberately the same list, since those are the only profiles columns
--   admin/hr (never self-service) can change on someone else's row. Every
--   self-service field (phone/address/avatar/date_of_birth/etc.) is
--   guaranteed to never produce a log row, by both the trigger's own WHEN
--   clause and a second check inside the function body.
-- - offboardings: insert always logged (opening a case is HR-significant
--   and approval_decisions never covers it); update only when status moves
--   to 'completed' or 'withdrawn' -- the 'active'/'rejected' transitions
--   are skipped because decide_approval() already writes an
--   approval_decisions row for those, and logging them here too would be a
--   pure duplicate.
-- - pay_runs: update only, only when status moves to 'finalized' or 'paid'
--   -- draft-stage edits are noise; only the two irreversible financial
--   transitions matter.
-- - Deliberately excluded: attendance (high-frequency, no admin signal),
--   leave_requests/expenses/time_entries/profile_change_requests (fully
--   covered by approval_decisions at every decision point; pre-decision
--   states are self-service), tasks/employee_documents/payslips/
--   payslip_items (self/manager-service or derived), approval_chains
--   parent row (auto-seeded, essentially never mutated directly -- the
--   real activity is on approval_chain_steps, which is instrumented).
--
-- Every table above already has an admin_hr delete policy (confirmed
-- against 0001/0009/0010/0011/0012/0013/0018/0020/0022), so every one of
-- them gets all three (insert/update/delete) triggers from the start --
-- this is exactly the class of gap 0026 had to patch after the fact for
-- profile_change_requests (a DELETE path with no DELETE trigger wired up).
-- ============================================================================

-- Idempotent guards throughout this migration: a first attempt at this file
-- errored partway through and left the type/table/function created but the
-- trigger attachments missing, so every statement below is safe to re-run
-- from any partial state.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'audit_action') then
    create type public.audit_action as enum ('insert', 'update', 'delete');
  end if;
end $$;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Denormalized (same reasoning as approval_decisions) so history survives
  -- the actor's profile being deleted later.
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  actor_email text,
  table_name text not null,
  record_id uuid not null,
  action public.audit_action not null,
  -- INSERT: to_jsonb(new) (full row). DELETE: to_jsonb(old) (full row --
  -- this is why a deleted department's name is still readable in history).
  -- UPDATE: only the changed columns, as {"col": {"old": ..., "new": ...}}.
  diff jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_company_id_created_at_idx on public.audit_logs (company_id, created_at desc);
create index if not exists audit_logs_table_name_idx on public.audit_logs (table_name);
create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);

-- No set_updated_at trigger -- this table is append-only, never updated.

alter table public.audit_logs enable row level security;

drop policy if exists "super_admin_can_view_audit_logs" on public.audit_logs;
create policy "super_admin_can_view_audit_logs"
  on public.audit_logs for select
  using (public.is_super_admin());

drop policy if exists "admin_hr_can_view_audit_logs" on public.audit_logs;
create policy "admin_hr_can_view_audit_logs"
  on public.audit_logs for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- No insert/update/delete policy for any role, including admin/hr --
-- every write goes exclusively through log_audit_event() below, which is
-- security definer and so bypasses RLS entirely (same pattern as
-- sync_approval_request() writing into approval_requests with no matching
-- insert policy). This makes audit_logs genuinely tamper-evident even from
-- company_admin/hr.

create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_record_id uuid;
  v_diff jsonb := '{}'::jsonb;
  v_old jsonb;
  v_new jsonb;
  v_key text;
  v_actor_id uuid := auth.uid();
  v_actor_name text;
  v_actor_email text;
  v_profile_fields text[] := array[
    'role','company_id','branch_id','department_id','manager_id','shift_id',
    'employment_type','employee_status','employee_number','job_title',
    'joining_date','confirmation_date','probation_end_date',
    'contract_start_date','contract_end_date','work_location','is_active'
  ];
begin
  if v_actor_id is null then
    v_actor_name := 'System';
  else
    select full_name, email into v_actor_name, v_actor_email
    from public.profiles where id = v_actor_id;
    v_actor_name := coalesce(v_actor_name, v_actor_email, 'Unknown');
  end if;

  v_record_id := coalesce(new.id, old.id);

  -- approval_chain_steps has no company_id column of its own; resolve via
  -- the parent chain. coalesce(new, old) since new.chain_id doesn't exist
  -- on DELETE.
  if TG_TABLE_NAME = 'approval_chain_steps' then
    select company_id into v_company_id from public.approval_chains
    where id = coalesce(new.chain_id, old.chain_id);
  else
    v_company_id := coalesce(new.company_id, old.company_id);
  end if;

  if TG_TABLE_NAME = 'profiles' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    foreach v_key in array v_profile_fields loop
      if v_old -> v_key is distinct from v_new -> v_key then
        v_diff := v_diff || jsonb_build_object(
          v_key, jsonb_build_object('old', v_old -> v_key, 'new', v_new -> v_key)
        );
      end if;
    end loop;
    if v_diff = '{}'::jsonb then
      return new; -- no employment field actually changed; nothing to log
    end if;
  elsif TG_OP = 'INSERT' then
    v_diff := to_jsonb(new);
  elsif TG_OP = 'DELETE' then
    v_diff := to_jsonb(old);
  elsif TG_OP = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    for v_key in select jsonb_object_keys(v_new) loop
      if v_key = 'updated_at' then continue; end if; -- always differs, never meaningful
      if v_old -> v_key is distinct from v_new -> v_key then
        v_diff := v_diff || jsonb_build_object(
          v_key, jsonb_build_object('old', v_old -> v_key, 'new', v_new -> v_key)
        );
      end if;
    end loop;
    if v_diff = '{}'::jsonb then
      return new; -- pure touch update, nothing meaningful changed
    end if;
  end if;

  insert into public.audit_logs
    (company_id, actor_id, actor_name, actor_email, table_name, record_id, action, diff)
  values
    (v_company_id, v_actor_id, v_actor_name, v_actor_email, TG_TABLE_NAME, v_record_id,
     lower(TG_OP)::public.audit_action, v_diff);

  return coalesce(new, old);
end;
$$;

-- ----------------------------------------------------------------------------
-- Trigger attachments
-- ----------------------------------------------------------------------------

-- Full insert/update/delete, whole-row diff.
drop trigger if exists log_audit_event_on_insert on public.branches;
create trigger log_audit_event_on_insert after insert on public.branches
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.branches;
create trigger log_audit_event_on_update after update on public.branches
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.branches;
create trigger log_audit_event_on_delete after delete on public.branches
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.departments;
create trigger log_audit_event_on_insert after insert on public.departments
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.departments;
create trigger log_audit_event_on_update after update on public.departments
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.departments;
create trigger log_audit_event_on_delete after delete on public.departments
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.shifts;
create trigger log_audit_event_on_insert after insert on public.shifts
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.shifts;
create trigger log_audit_event_on_update after update on public.shifts
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.shifts;
create trigger log_audit_event_on_delete after delete on public.shifts
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.leave_types;
create trigger log_audit_event_on_insert after insert on public.leave_types
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.leave_types;
create trigger log_audit_event_on_update after update on public.leave_types
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.leave_types;
create trigger log_audit_event_on_delete after delete on public.leave_types
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.expense_categories;
create trigger log_audit_event_on_insert after insert on public.expense_categories
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.expense_categories;
create trigger log_audit_event_on_update after update on public.expense_categories
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.expense_categories;
create trigger log_audit_event_on_delete after delete on public.expense_categories
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.salary_components;
create trigger log_audit_event_on_insert after insert on public.salary_components
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.salary_components;
create trigger log_audit_event_on_update after update on public.salary_components
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.salary_components;
create trigger log_audit_event_on_delete after delete on public.salary_components
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.announcements;
create trigger log_audit_event_on_insert after insert on public.announcements
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.announcements;
create trigger log_audit_event_on_update after update on public.announcements
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.announcements;
create trigger log_audit_event_on_delete after delete on public.announcements
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.holidays;
create trigger log_audit_event_on_insert after insert on public.holidays
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.holidays;
create trigger log_audit_event_on_update after update on public.holidays
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.holidays;
create trigger log_audit_event_on_delete after delete on public.holidays
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.company_events;
create trigger log_audit_event_on_insert after insert on public.company_events
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.company_events;
create trigger log_audit_event_on_update after update on public.company_events
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.company_events;
create trigger log_audit_event_on_delete after delete on public.company_events
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.approval_chain_steps;
create trigger log_audit_event_on_insert after insert on public.approval_chain_steps
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.approval_chain_steps;
create trigger log_audit_event_on_update after update on public.approval_chain_steps
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.approval_chain_steps;
create trigger log_audit_event_on_delete after delete on public.approval_chain_steps
  for each row execute function public.log_audit_event();

drop trigger if exists log_audit_event_on_insert on public.salary_structures;
create trigger log_audit_event_on_insert after insert on public.salary_structures
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.salary_structures;
create trigger log_audit_event_on_update after update on public.salary_structures
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_delete on public.salary_structures;
create trigger log_audit_event_on_delete after delete on public.salary_structures
  for each row execute function public.log_audit_event();

-- companies: update only.
drop trigger if exists log_audit_event_on_update on public.companies;
create trigger log_audit_event_on_update after update on public.companies
  for each row execute function public.log_audit_event();

-- profiles: update only, restricted to the employment-fields subset --
-- this WHEN clause mirrors guard_profile_updates()'s own condition, so a
-- self-service phone/address/avatar edit never even fires the function.
drop trigger if exists log_audit_event_on_update on public.profiles;
create trigger log_audit_event_on_update after update on public.profiles
  for each row when (
    old.role is distinct from new.role
    or old.company_id is distinct from new.company_id
    or old.branch_id is distinct from new.branch_id
    or old.department_id is distinct from new.department_id
    or old.manager_id is distinct from new.manager_id
    or old.shift_id is distinct from new.shift_id
    or old.employment_type is distinct from new.employment_type
    or old.employee_status is distinct from new.employee_status
    or old.employee_number is distinct from new.employee_number
    or old.job_title is distinct from new.job_title
    or old.joining_date is distinct from new.joining_date
    or old.confirmation_date is distinct from new.confirmation_date
    or old.probation_end_date is distinct from new.probation_end_date
    or old.contract_start_date is distinct from new.contract_start_date
    or old.contract_end_date is distinct from new.contract_end_date
    or old.work_location is distinct from new.work_location
    or old.is_active is distinct from new.is_active
  )
  execute function public.log_audit_event();

-- offboardings: insert always; update only on completion/withdrawal (the
-- active/rejected transitions are already covered by approval_decisions).
drop trigger if exists log_audit_event_on_insert on public.offboardings;
create trigger log_audit_event_on_insert after insert on public.offboardings
  for each row execute function public.log_audit_event();
drop trigger if exists log_audit_event_on_update on public.offboardings;
create trigger log_audit_event_on_update after update on public.offboardings
  for each row when (old.status is distinct from new.status and new.status in ('completed', 'withdrawn'))
  execute function public.log_audit_event();

-- pay_runs: update only, only on the two irreversible financial-control
-- transitions.
drop trigger if exists log_audit_event_on_update on public.pay_runs;
create trigger log_audit_event_on_update after update on public.pay_runs
  for each row when (old.status is distinct from new.status and new.status in ('finalized', 'paid'))
  execute function public.log_audit_event();
