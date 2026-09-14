-- ============================================================================
-- Shift Management enhancement, part 2: manager-requests/HR-approves shift
-- changes, wired into the existing generic Approval Workflow Engine
-- exactly the way Employee Requests/Benefit Claims already are.
--
-- sync_approval_request(), guard_approval_chain_step_types(),
-- decide_approval(), and seed_default_approval_chains() are re-declared
-- wholesale (Postgres functions are replaced in full, not patched) --
-- every existing branch is copied byte-for-byte from 0046
-- (module22b_benefit_claims.sql, confirmed via grep to be the latest
-- migration touching any of these four functions) with exactly one new
-- branch added to each for 'shift_change'. notify_on_approval_decision()
-- is copied from 0047 (its own latest version) for the same reason.
--
-- Two real hazards found and fixed while re-declaring decide_approval()
-- and notify_on_approval_decision() (independent of the new subject type,
-- these protect every future addition too):
-- 1. `get diagnostics v_rows = row_count` sat outside the if/elsif chain,
--    so a subject_type with no matching branch silently "succeeded" with
--    zero effect instead of erroring (it measured the prior INSERT INTO
--    approval_decisions, always 1 row). Now raises explicitly.
-- 2. notify_on_approval_decision()'s case had no else (exactly why 0047
--    had to exist as a hotfix for benefit_claim) -- now raises explicitly
--    instead of a bare "case not found" the next time a branch is missed.
-- ============================================================================

create table public.shift_change_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- The subject employee, NOT the requester -- sync_approval_request() is
  -- generic over new.employee_id, and manager-of-record RLS visibility on
  -- approval_requests (as well as the decision notification recipient)
  -- both depend on this being the person the change is about.
  employee_id uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  current_shift_id uuid references public.shifts (id) on delete set null,
  requested_shift_id uuid references public.shifts (id) on delete set null,
  effective_date date not null,
  reason text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Only one pending request per employee at a time.
create unique index shift_change_requests_one_pending_idx
  on public.shift_change_requests (employee_id)
  where status = 'pending';

create index shift_change_requests_company_idx on public.shift_change_requests (company_id);
create index shift_change_requests_requested_by_idx on public.shift_change_requests (requested_by);

create trigger set_updated_at before update on public.shift_change_requests
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard, same class of problem as guard_benefit_claim_updates:
-- RLS row policies gate which rows the requester can touch, not which
-- columns or state transitions.
-- ----------------------------------------------------------------------------
create or replace function public.guard_shift_change_request_updates()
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

  if new.requested_by = auth.uid() then
    if old.status <> 'pending' then
      raise exception 'You cannot change a request that has already been reviewed.';
    end if;
    if new.status <> 'cancelled'
      or new.employee_id is distinct from old.employee_id
      or new.current_shift_id is distinct from old.current_shift_id
      or new.requested_shift_id is distinct from old.requested_shift_id
      or new.effective_date is distinct from old.effective_date
    then
      raise exception 'You can only cancel a pending shift change request.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this request.';
end;
$$;

create trigger guard_shift_change_request_updates
  before update on public.shift_change_requests
  for each row execute function public.guard_shift_change_request_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.shift_change_requests enable row level security;

create policy "super_admin_full_access_shift_change_requests"
  on public.shift_change_requests for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_shift_change_requests"
  on public.shift_change_requests for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "managers_view_own_submitted_shift_change_requests"
  on public.shift_change_requests for select
  using (requested_by = auth.uid());

create policy "employees_view_own_shift_change_requests"
  on public.shift_change_requests for select
  using (employee_id = auth.uid());

create policy "managers_insert_shift_change_requests_for_reports"
  on public.shift_change_requests for insert
  with check (
    requested_by = auth.uid()
    and company_id = public.current_company_id()
    and status = 'pending'
    and exists (
      select 1 from public.profiles
      where id = shift_change_requests.employee_id and manager_id = auth.uid()
    )
  );

create policy "managers_cancel_own_pending_shift_change_requests"
  on public.shift_change_requests for update
  using (requested_by = auth.uid() and status = 'pending')
  with check (requested_by = auth.uid() and company_id = public.current_company_id());

-- ----------------------------------------------------------------------------
-- Wire it into the approval-chain engine.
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
    when 'employee_requests' then
      v_subject_type := 'employee_request';
      v_awaiting_status := 'submitted';
    when 'benefit_claims' then
      v_subject_type := 'benefit_claim';
      v_awaiting_status := 'submitted';
    when 'shift_change_requests' then
      v_subject_type := 'shift_change';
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
  after insert on public.shift_change_requests
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.shift_change_requests
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

-- Shift Change joins Offboarding/Time Entries/Profile Changes/Employee
-- Requests/Benefit Claims as admin_hr-only -- a manager submitting a
-- request obviously cannot also be its approver.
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

  if v_subject_type in ('offboarding', 'time_entry', 'profile_change', 'employee_request', 'benefit_claim', 'shift_change') and new.approver_type <> 'admin_hr' then
    raise exception 'Offboarding, Time Entries, Profile Changes, Employee Requests, Benefit Claims, and Shift Changes only support an admin/hr approval step.';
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
  v_scr_requested_by uuid;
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
    elsif p_subject_type = 'employee_request' then
      update public.employee_requests
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end)::public.employee_request_status,
          reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes
      where id = p_subject_id and status = 'submitted';
    elsif p_subject_type = 'benefit_claim' then
      update public.benefit_claims
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end)::public.benefit_claim_status,
          reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes
      where id = p_subject_id and status = 'submitted';
    elsif p_subject_type = 'shift_change' then
      select requested_by into v_scr_requested_by
      from public.shift_change_requests where id = p_subject_id;

      if v_scr_requested_by = auth.uid() then
        raise exception 'You cannot approve your own shift change request.';
      end if;

      -- Side effect FIRST, status update LAST: `get diagnostics` below
      -- measures whichever statement runs last in this branch, and the
      -- double-decide guard depends on that being the status update.
      -- effective_from is clamped to today if HR sat on the request past
      -- its requested effective date, rather than backdating -- attendance
      -- must never be re-judged retroactively.
      if p_decision = 'approved' then
        insert into public.employee_shift_assignments
          (company_id, employee_id, shift_id, effective_from, assignment_source, assigned_by, requested_by, reason)
        select
          scr.company_id, scr.employee_id, scr.requested_shift_id,
          greatest(scr.effective_date, current_date),
          'manager_request_approved', auth.uid(), scr.requested_by, scr.reason
        from public.shift_change_requests scr
        where scr.id = p_subject_id and scr.status = 'pending'
        on conflict (employee_id, effective_from) do update
        set shift_id = excluded.shift_id,
            assignment_source = excluded.assignment_source,
            assigned_by = excluded.assigned_by,
            requested_by = excluded.requested_by,
            reason = excluded.reason;
      end if;

      update public.shift_change_requests
      set status = (case when p_decision = 'approved' then 'approved' else 'rejected' end),
          reviewed_by = auth.uid(), reviewed_at = now(),
          rejection_reason = (case when p_decision = 'rejected' then p_notes else null end)
      where id = p_subject_id and status = 'pending';
    else
      raise exception 'decide_approval(): no handler for subject type %', p_subject_type;
    end if;

    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'This request was already decided.';
    end if;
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
-- Seed: every existing company gets a fixed 1-step admin_hr chain for
-- shift_change immediately (backfill), and every future company gets the
-- same via the existing after-insert trigger on companies.
-- ----------------------------------------------------------------------------
with new_chains as (
  insert into public.approval_chains (company_id, subject_type)
  select id, 'shift_change'::public.approval_subject_type from public.companies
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

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'employee_request') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'admin_hr');

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'benefit_claim') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'admin_hr');

  insert into public.approval_chains (company_id, subject_type) values (new.id, 'shift_change') returning id into v_chain_id;
  insert into public.approval_chain_steps (chain_id, step_order, approver_type) values (v_chain_id, 1, 'admin_hr');

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Notifications: reuse the existing 'approval_decision' type, no new enum
-- value needed. Also notifies the requesting manager, which the existing
-- trigger never did for ANY subject type (it only ever notified the
-- subject employee) -- a real gap against "HR approves/rejects -> manager
-- notified", fixed here alongside adding the shift_change branch.
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_approval_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_label text;
  v_link text;
begin
  case new.subject_type
    when 'leave_request' then v_label := 'leave request'; v_link := '/leave';
    when 'expense' then v_label := 'expense'; v_link := '/expenses';
    when 'time_entry' then v_label := 'time entry'; v_link := '/time-entries';
    when 'offboarding' then v_label := 'offboarding request'; v_link := '/offboarding';
    when 'profile_change' then v_label := 'profile change request'; v_link := '/profile';
    when 'employee_request' then v_label := 'request'; v_link := '/requests';
    when 'benefit_claim' then v_label := 'benefit claim'; v_link := '/benefits';
    when 'shift_change' then v_label := 'shift change request'; v_link := '/attendance/team';
    else
      raise exception 'notify_on_approval_decision(): no handler for subject type %', new.subject_type;
  end case;

  insert into public.notifications (company_id, recipient_id, type, title, link)
  values (
    new.company_id,
    new.employee_id,
    'approval_decision',
    'Your ' || v_label || ' was ' || new.decision,
    v_link
  );

  if new.subject_type = 'shift_change' then
    insert into public.notifications (company_id, recipient_id, type, title, link)
    select
      new.company_id,
      scr.requested_by,
      'approval_decision',
      'The shift change request you submitted was ' || new.decision,
      v_link
    from public.shift_change_requests scr
    where scr.id = new.subject_id and scr.requested_by is distinct from new.employee_id;
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Self-check: catch a dropped branch at migration-apply time instead of
-- silently breaking another module. Every approval_subject_type enum
-- label must appear as a quoted literal in decide_approval()'s source.
-- ----------------------------------------------------------------------------
do $$
declare
  v_missing text;
  v_src text;
begin
  select pg_get_functiondef(p.oid) into v_src
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'decide_approval';

  select string_agg(e.enumlabel, ', ') into v_missing
  from pg_enum e
  join pg_type t on t.oid = e.enumtypid
  where t.typname = 'approval_subject_type'
    and position(quote_literal(e.enumlabel) in v_src) = 0;

  if v_missing is not null then
    raise exception 'decide_approval() lost branches for: %', v_missing;
  end if;
end $$;
