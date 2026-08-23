-- ============================================================================
-- Module 5 follow-up: prevents gaming policies keyed off date_of_birth (the
-- motivating case: an employee sets their birthday, receives whatever
-- company_admin/hr's policy attaches to it, then edits it again hoping to
-- trigger the same policy a second time). The first time an employee sets
-- their own date_of_birth (it was previously null), the self-service save
-- still applies immediately -- there's nothing to game yet. Any edit AFTER
-- that goes through this table instead: a pending request company_admin/hr
-- must approve before the new value actually takes effect, integrated into
-- the same approval-chain engine built in 0022/0023 rather than a bespoke
-- one-off flow, so it shows up in the existing unified /approvals inbox for
-- free. Always a fixed 1-step admin_hr chain (like Offboarding/Time
-- Entries) -- a manager has no business deciding this, and the DB enforces
-- that the same way it already does for those two.
--
-- Requires 0024 (adds the 'profile_change' approval_subject_type value) to
-- already be applied and committed -- Postgres won't allow a new enum value
-- to be used in the same transaction that adds it.
-- ============================================================================

create type public.profile_change_status as enum ('pending', 'approved', 'rejected');

create table public.profile_change_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  -- Text, not a real enum, and constrained to just one value for now -- easy
  -- to extend to other fields later without another migration touching the
  -- column type, but nothing else in this migration supports any value
  -- other than 'date_of_birth' yet (see decide_approval's profile_change
  -- branch below).
  field_name text not null check (field_name in ('date_of_birth')),
  old_value text,
  new_value text not null,
  status public.profile_change_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profile_change_requests_company_id_idx on public.profile_change_requests (company_id);
create index profile_change_requests_employee_id_idx on public.profile_change_requests (employee_id);

-- One open request per employee+field at a time.
create unique index profile_change_requests_one_open_per_field
  on public.profile_change_requests (employee_id, field_name)
  where status = 'pending';

create trigger set_updated_at before update on public.profile_change_requests
  for each row execute function public.set_updated_at();

-- Nobody self-service-updates a request once created (only decide_approval,
-- as company_admin/hr, ever transitions it) -- withdrawing is a delete of
-- the still-pending row instead (RLS below), not a status transition.
create or replace function public.guard_profile_change_request_updates()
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

  raise exception 'You do not have permission to update this profile change request.';
end;
$$;

create trigger guard_profile_change_request_updates
  before update on public.profile_change_requests
  for each row execute function public.guard_profile_change_request_updates();

alter table public.profile_change_requests enable row level security;

create policy "super_admin_full_access_profile_change_requests"
  on public.profile_change_requests for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_profile_change_requests"
  on public.profile_change_requests for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_profile_change_requests"
  on public.profile_change_requests for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_profile_change_requests"
  on public.profile_change_requests for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status = 'pending'
  );

create policy "employees_delete_own_pending_profile_change_requests"
  on public.profile_change_requests for delete
  using (employee_id = auth.uid() and status = 'pending');

-- ----------------------------------------------------------------------------
-- Wire it into the approval-chain engine: sync_approval_request() needs to
-- know this table's awaiting-decision status and how to map it to a
-- subject_type; decide_approval() needs a branch that both closes out the
-- request AND (only on approval) actually applies the change to profiles,
-- since -- unlike the other four subject types -- this table's own status
-- flip doesn't automatically make the real-world change happen.
-- ----------------------------------------------------------------------------
create or replace function public.sync_approval_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subject_type public.approval_subject_type;
  v_awaiting_status text;
  v_chain_id uuid;
  v_steps public.approval_step_type[];
begin
  case TG_TABLE_NAME
    when 'leave_requests' then
      v_subject_type := 'leave_request';
      v_awaiting_status := 'pending';
    when 'expenses' then
      v_subject_type := 'expense';
      v_awaiting_status := 'submitted';
    when 'time_entries' then
      v_subject_type := 'time_entry';
      v_awaiting_status := 'submitted';
    when 'offboardings' then
      v_subject_type := 'offboarding';
      v_awaiting_status := 'requested';
    when 'profile_change_requests' then
      v_subject_type := 'profile_change';
      v_awaiting_status := 'pending';
  end case;

  if new.status::text = v_awaiting_status then
    select id into v_chain_id from public.approval_chains
    where company_id = new.company_id and subject_type = v_subject_type;

    if v_chain_id is not null then
      select array_agg(approver_type order by step_order) into v_steps
      from public.approval_chain_steps
      where chain_id = v_chain_id;
    end if;

    if v_steps is null or array_length(v_steps, 1) is null then
      v_steps := array['admin_hr']::public.approval_step_type[];
    end if;

    insert into public.approval_requests
      (company_id, subject_type, subject_id, employee_id, chain_id, steps, current_step_order)
    values
      (new.company_id, v_subject_type, new.id, new.employee_id, v_chain_id, v_steps, 1)
    on conflict (subject_type, subject_id) do update
    set chain_id = excluded.chain_id,
        steps = excluded.steps,
        current_step_order = 1,
        employee_id = excluded.employee_id,
        updated_at = now();
  else
    delete from public.approval_requests
    where subject_type = v_subject_type and subject_id = new.id;
  end if;

  return new;
end;
$$;

create trigger sync_approval_request_on_insert
  after insert on public.profile_change_requests
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.profile_change_requests
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

-- Offboarding/Time Entries/Profile Changes are all deliberately fixed to
-- admin_hr-only -- none of their guard triggers have a manager branch.
create or replace function public.guard_approval_chain_step_types()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subject_type public.approval_subject_type;
begin
  select subject_type into v_subject_type
  from public.approval_chains where id = new.chain_id;

  if v_subject_type in ('offboarding', 'time_entry', 'profile_change') and new.approver_type <> 'admin_hr' then
    raise exception 'Offboarding, Time Entries, and Profile Changes only support an admin/hr approval step.';
  end if;

  return new;
end;
$$;

create or replace function public.decide_approval(
  p_subject_type public.approval_subject_type,
  p_subject_id uuid,
  p_decision public.approval_decision_type,
  p_notes text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_request public.approval_requests%rowtype;
  actor_role public.user_role;
  is_manager_of_record boolean;
  v_current_step public.approval_step_type;
  v_is_final boolean;
  v_finalize boolean;
  v_rows int;
begin
  select * into v_request from public.approval_requests
  where subject_type = p_subject_type and subject_id = p_subject_id;

  if not found then
    raise exception 'No pending approval found for this item.';
  end if;

  select role into actor_role from public.profiles where id = auth.uid();
  is_manager_of_record := exists (
    select 1 from public.profiles
    where id = v_request.employee_id and manager_id = auth.uid()
  );

  v_current_step := v_request.steps[v_request.current_step_order];
  v_is_final := v_request.current_step_order >= array_length(v_request.steps, 1);

  if actor_role in ('company_admin', 'hr') or actor_role = 'super_admin' then
    v_finalize := true;
  elsif is_manager_of_record and v_current_step = 'manager_of_record' then
    v_finalize := (p_decision = 'rejected') or v_is_final;
  else
    raise exception 'You do not have permission to decide this approval.';
  end if;

  insert into public.approval_decisions
    (approval_request_id, company_id, subject_type, subject_id, employee_id, step_order, approver_id, decision, notes)
  values
    (v_request.id, v_request.company_id, p_subject_type, p_subject_id, v_request.employee_id,
     v_request.current_step_order, auth.uid(), p_decision, p_notes);

  if v_finalize then
    if p_subject_type = 'leave_request' then
      update public.leave_requests
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end)::public.leave_request_status,
          reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes
      where id = p_subject_id and status = 'pending';
    elsif p_subject_type = 'expense' then
      update public.expenses
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end)::public.expense_status,
          reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes
      where id = p_subject_id and status = 'submitted';
    elsif p_subject_type = 'time_entry' then
      update public.time_entries
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end)::public.time_entry_status,
          reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes
      where id = p_subject_id and status = 'submitted';
    elsif p_subject_type = 'offboarding' then
      update public.offboardings
      set status = (case when p_decision = 'approved' then 'active' else 'rejected' end)::public.offboarding_status,
          decided_by = auth.uid(), decided_at = now()
      where id = p_subject_id and status = 'requested';
    elsif p_subject_type = 'profile_change' then
      -- Only field_name currently supported is 'date_of_birth' (enforced by
      -- the table's own check constraint) -- add more explicit branches
      -- here if this is ever extended to other fields, same reasoning as
      -- the other subject types above: explicit per-field writes, not
      -- dynamic column-name SQL.
      if p_decision = 'approved' then
        update public.profiles
        set date_of_birth = pcr.new_value::date
        from public.profile_change_requests pcr
        where profiles.id = pcr.employee_id
          and pcr.id = p_subject_id
          and pcr.field_name = 'date_of_birth'
          and pcr.status = 'pending';
      end if;

      update public.profile_change_requests
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end)::public.profile_change_status,
          reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes
      where id = p_subject_id and status = 'pending';
    end if;

    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'This request was already decided.';
    end if;
    -- sync_approval_request(), firing off the update above, deletes the
    -- approval_requests row automatically.
  else
    update public.approval_requests
    set current_step_order = current_step_order + 1
    where id = v_request.id and current_step_order = v_request.current_step_order;

    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'This request was already decided.';
    end if;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- Patch guard_profile_updates(): a self-editing user may still set
-- date_of_birth for the FIRST time freely (old value was null -- nothing to
-- game yet), but once it's set, any further change to their own row must go
-- through profile_change_requests instead of a direct write. Every other
-- branch/check in this function is byte-for-byte unchanged from 0009.
-- Note: since company_admin/hr editing their OWN row already falls through
-- to this same self-edit branch (existing behavior, not new), a sole
-- admin/hr approving their own date-of-birth change request would still
-- have this direct write rejected -- decide_approval buys atomicity, not an
-- exemption from this rule. That's an accepted, narrow consequence of "a
-- second pair of eyes must sign off," not a bug: a company with more than
-- one admin/hr (or a super_admin) can still complete it.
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

    if old.date_of_birth is not null and new.date_of_birth is distinct from old.date_of_birth then
      raise exception 'Date of birth is already set -- submit a change request for HR to review instead of editing it directly.';
    end if;

    return new;
  end if;

  raise exception 'You do not have permission to update this profile.';
end;
$$;

-- ----------------------------------------------------------------------------
-- Seed: every existing company gets a fixed 1-step admin_hr chain for
-- profile_change, and every future company gets the same via the existing
-- after-insert trigger on companies.
-- ----------------------------------------------------------------------------
with new_chains as (
  insert into public.approval_chains (company_id, subject_type)
  select id, 'profile_change'::public.approval_subject_type from public.companies
  on conflict (company_id, subject_type) do nothing
  returning id
)
insert into public.approval_chain_steps (chain_id, step_order, approver_type)
select id, 1, 'admin_hr'::public.approval_step_type from new_chains;

create or replace function public.seed_default_approval_chains()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chain_id uuid;
begin
  insert into public.approval_chains (company_id, subject_type) values (new.id, 'leave_request') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'manager_of_record');

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'expense') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'manager_of_record');

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'offboarding') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'admin_hr');

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'time_entry') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'admin_hr');

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'profile_change') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'admin_hr');

  return new;
end;
$$;
