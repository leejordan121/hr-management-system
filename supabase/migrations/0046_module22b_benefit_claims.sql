-- ============================================================================
-- Module 22 follow-on: Benefit Claims
-- Tracks usage against a plan's annual_limit -- an employee submits a claim
-- amount (what the insurer reported as used), HR reviews it, and once
-- approved it counts toward that plan's running total for the employee's
-- current enrollment period. Same draft -> submitted -> approved/rejected
-- shape as Time Entries/Employee Requests, reviewed by company_admin/hr
-- only -- no manager-of-record tier, matching Benefits' existing posture
-- (benefit_enrollments already has no manager policies either).
--
-- Integrated into the approval-chain engine built in 0022/0023, following
-- the exact same additive pattern as Employee Requests (0039/0040):
-- sync_approval_request(), guard_approval_chain_step_types(),
-- decide_approval(), and seed_default_approval_chains() each gain one new
-- branch for 'benefit_claim', without touching the other six subject
-- types' existing logic.
--
-- Requires 0045 (adds the 'benefit_claim' approval_subject_type value) to
-- already be applied and committed.
--
-- "Never destroy history": benefit_claims.enrollment_id is on delete
-- restrict, same reasoning as benefit_enrollments.plan_id.
-- ============================================================================

alter table public.benefit_plans
  add column annual_limit numeric(10, 2);

create type public.benefit_claim_status as enum ('draft', 'submitted', 'approved', 'rejected');

create table public.benefit_claims (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  enrollment_id uuid not null references public.benefit_enrollments (id) on delete restrict,
  amount numeric(10, 2) not null check (amount > 0),
  claim_date date not null,
  description text,
  status public.benefit_claim_status not null default 'draft',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index benefit_claims_company_id_idx on public.benefit_claims (company_id);
create index benefit_claims_employee_id_idx on public.benefit_claims (employee_id);
create index benefit_claims_enrollment_id_idx on public.benefit_claims (enrollment_id);
create index benefit_claims_status_idx on public.benefit_claims (status);

create trigger set_updated_at before update on public.benefit_claims
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard, same class of problem as guard_time_entry_updates /
-- guard_employee_request_updates: RLS row policies gate which rows the
-- owner can touch, not which columns, and the draft/submitted/approved/
-- rejected state machine can't be expressed by row policies at all.
-- ----------------------------------------------------------------------------
create or replace function public.guard_benefit_claim_updates()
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
        raise exception 'You can only submit a draft claim, not set another status.';
      end if;
      return new;
    end if;

    if old.status = 'submitted' then
      if new.status <> 'draft'
        or new.enrollment_id is distinct from old.enrollment_id
        or new.amount is distinct from old.amount
        or new.claim_date is distinct from old.claim_date
        or new.description is distinct from old.description
      then
        raise exception 'You can only withdraw a submitted claim back to draft.';
      end if;
      return new;
    end if;

    raise exception 'You cannot edit this claim once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this claim.';
end;
$$;

create trigger guard_benefit_claim_updates
  before update on public.benefit_claims
  for each row execute function public.guard_benefit_claim_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.benefit_claims enable row level security;

create policy "super_admin_full_access_benefit_claims"
  on public.benefit_claims for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_benefit_claims"
  on public.benefit_claims for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_benefit_claims"
  on public.benefit_claims for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_benefit_claims"
  on public.benefit_claims for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
    and exists (
      select 1 from public.benefit_enrollments
      where id = benefit_claims.enrollment_id
        and employee_id = auth.uid()
        and status = 'enrolled'
    )
  );

create policy "employees_update_own_draft_or_submitted_benefit_claims"
  on public.benefit_claims for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted'))
  with check (employee_id = auth.uid() and company_id = public.current_company_id());

create policy "employees_delete_own_draft_benefit_claims"
  on public.benefit_claims for delete
  using (employee_id = auth.uid() and status = 'draft');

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
  after insert on public.benefit_claims
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.benefit_claims
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

-- Offboarding/Time Entries/Profile Changes/Employee Requests/Benefit Claims
-- are all deliberately fixed to admin_hr-only -- none of their guard
-- triggers have a manager branch.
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

  if v_subject_type in ('offboarding', 'time_entry', 'profile_change', 'employee_request', 'benefit_claim') and new.approver_type <> 'admin_hr' then
    raise exception 'Offboarding, Time Entries, Profile Changes, Employee Requests, and Benefit Claims only support an admin/hr approval step.';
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
-- benefit_claim immediately (backfill), and every future company gets the
-- same via the existing after-insert trigger on companies.
-- ----------------------------------------------------------------------------
with new_chains as (
  insert into public.approval_chains (company_id, subject_type)
  select id, 'benefit_claim'::public.approval_subject_type from public.companies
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

  return new;
end;
$$;
