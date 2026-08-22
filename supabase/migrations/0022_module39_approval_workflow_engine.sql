-- ============================================================================
-- Module 39: Approval Workflow Engine
-- Leave (0010/0015), Expenses (0012), Offboarding (0019), and Time Entries
-- (0021) each hardcode their own single-step "manager-of-record OR admin/hr,
-- whichever acts first" (Leave/Expenses) or "admin/hr only" (Offboarding/
-- Time Entries) approval logic. This migration adds a genuinely configurable
-- multi-step chain engine sitting on top of all four, without duplicating
-- their state machines: each subject table keeps its own status column as
-- the source of truth for "approved"/"rejected"/etc, and only two triggers
-- (sync_approval_request, and a small patch to the Leave/Expenses guard
-- triggers in 0023) need to know the engine exists at all.
--
-- The default seed below reproduces every module's CURRENT behavior exactly
-- -- nothing observable changes until a company_admin/hr explicitly
-- reconfigures a chain to more than one step via the new /company/
-- approval-chains page.
-- ============================================================================

create type public.approval_subject_type as enum ('leave_request', 'expense', 'offboarding', 'time_entry');
create type public.approval_step_type as enum ('manager_of_record', 'admin_hr');
create type public.approval_decision_type as enum ('approved', 'rejected');

-- The CURRENT desired chain per company+subject_type. Always exactly one
-- row per pair; reconfiguring edits its approval_chain_steps, never this
-- row itself.
create table public.approval_chains (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  subject_type public.approval_subject_type not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, subject_type)
);

create index approval_chains_company_id_idx on public.approval_chains (company_id);

-- The ordered steps of the CURRENT config.
create table public.approval_chain_steps (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.approval_chains (id) on delete cascade,
  step_order int not null check (step_order > 0),
  approver_type public.approval_step_type not null,
  unique (chain_id, step_order)
);

-- Offboarding and Time Entries were deliberately scoped admin/hr-only when
-- built (no manager-of-record branch exists in either guard trigger) --
-- enforce that as a real DB constraint, not just a UI restriction, so a
-- future bug can't silently configure a manager step their guard trigger
-- would never actually honor.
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

  if v_subject_type in ('offboarding', 'time_entry') and new.approver_type <> 'admin_hr' then
    raise exception 'Offboarding and Time Entries only support an admin/hr approval step.';
  end if;

  return new;
end;
$$;

create trigger guard_approval_chain_step_types
  before insert or update on public.approval_chain_steps
  for each row execute function public.guard_approval_chain_step_types();

-- One row per subject instance while it's in flight through its chain.
-- `steps` is a SNAPSHOT of approval_chain_steps taken when the request was
-- created, not a live join -- this is what makes reconfiguring a chain
-- mid-flight safe: an in-flight request keeps using the step list it
-- started with, so it can never end up pointing at a step_order that no
-- longer exists. `employee_id` is denormalized from the subject row purely
-- so RLS here can use the exact same one-line shape already used
-- identically across all four subject tables, instead of a 4-way `case
-- subject_type` embedded in every policy.
create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  subject_type public.approval_subject_type not null,
  subject_id uuid not null,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  chain_id uuid references public.approval_chains (id) on delete set null,
  steps public.approval_step_type[] not null,
  current_step_order int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_type, subject_id)
);

create index approval_requests_company_id_idx on public.approval_requests (company_id);
create index approval_requests_employee_id_idx on public.approval_requests (employee_id);

create trigger set_updated_at before update on public.approval_requests
  for each row execute function public.set_updated_at();

-- Permanent audit trail. Deliberately NOT foreign-keyed to approval_requests
-- as its source of truth -- approval_requests rows are deleted the moment a
-- chain resolves, and a cascade-deleting FK would destroy the very history
-- this table exists to keep. `approval_request_id` is kept as a nullable,
-- best-effort convenience link (set null if the request is gone); every
-- field actually needed to display or authorize against a decision is
-- denormalized directly onto this row instead.
create table public.approval_decisions (
  id uuid primary key default gen_random_uuid(),
  approval_request_id uuid references public.approval_requests (id) on delete set null,
  company_id uuid not null references public.companies (id) on delete cascade,
  subject_type public.approval_subject_type not null,
  subject_id uuid not null,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  step_order int not null,
  approver_id uuid not null references public.profiles (id),
  decision public.approval_decision_type not null,
  notes text,
  decided_at timestamptz not null default now()
);

create index approval_decisions_subject_idx on public.approval_decisions (subject_type, subject_id);
create index approval_decisions_employee_id_idx on public.approval_decisions (employee_id);

-- ----------------------------------------------------------------------------
-- Automatic bookkeeping: fires on every insert/status-change on the four
-- subject tables and creates/refreshes/deletes the matching
-- approval_requests row. This is what lets every existing submit/withdraw
-- action across all four modules (there are more than a dozen call sites
-- once Expenses' and Time Entries' two submit paths each are counted) keep
-- working completely unchanged -- none of them need to know this engine
-- exists.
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
  end case;

  if new.status::text = v_awaiting_status then
    select id into v_chain_id from public.approval_chains
    where company_id = new.company_id and subject_type = v_subject_type;

    if v_chain_id is not null then
      select array_agg(approver_type order by step_order) into v_steps
      from public.approval_chain_steps
      where chain_id = v_chain_id;
    end if;

    -- No chain configured (shouldn't happen once seeding is in place) --
    -- fall back to a single admin_hr step so nothing is silently left with
    -- no eligible approver at all.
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
  after insert on public.leave_requests
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.leave_requests
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

create trigger sync_approval_request_on_insert
  after insert on public.expenses
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.expenses
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

create trigger sync_approval_request_on_insert
  after insert on public.time_entries
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.time_entries
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

create trigger sync_approval_request_on_insert
  after insert on public.offboardings
  for each row execute function public.sync_approval_request();
create trigger sync_approval_request_on_update
  after update on public.offboardings
  for each row when (old.status is distinct from new.status)
  execute function public.sync_approval_request();

-- ----------------------------------------------------------------------------
-- Guard trigger for approval_requests itself: RLS (below) gates which rows a
-- manager can reach, this gates which change is legal. A manager-of-record
-- may only advance current_step_order by exactly 1, only when it's genuinely
-- their step and it isn't the chain's final step (a manager's *final*-step
-- approval never touches this table directly -- it's a side effect of
-- decide_approval's subject-table update, which sync_approval_request()
-- picks up and turns into a delete). Nobody else may touch this table at
-- all outside the security-definer sync trigger.
-- ----------------------------------------------------------------------------
create or replace function public.guard_approval_request_updates()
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
    return new;
  end if;

  is_manager_of_record := exists (
    select 1 from public.profiles
    where id = old.employee_id and manager_id = auth.uid()
  );

  if is_manager_of_record
    and old.steps[old.current_step_order] = 'manager_of_record'
    and old.current_step_order < array_length(old.steps, 1)
    and new.current_step_order = old.current_step_order + 1
    and new.subject_type is not distinct from old.subject_type
    and new.subject_id is not distinct from old.subject_id
    and new.employee_id is not distinct from old.employee_id
    and new.company_id is not distinct from old.company_id
    and new.chain_id is not distinct from old.chain_id
    and new.steps is not distinct from old.steps
  then
    return new;
  end if;

  raise exception 'You do not have permission to update this approval request.';
end;
$$;

create trigger guard_approval_request_updates
  before update on public.approval_requests
  for each row execute function public.guard_approval_request_updates();

-- ----------------------------------------------------------------------------
-- decide_approval: the single entry point every review action now calls.
-- security invoker (deliberately, same reasoning as complete_offboarding in
-- 0019): the actual subject-table write below still runs as the real
-- calling user and still passes through that table's own guard trigger and
-- RLS -- this function buys atomicity across two related writes, not extra
-- privilege. Admin/hr always finalizes immediately regardless of which step
-- a request is sitting at (preserving the "admin/hr can always act"
-- invariant every module already has); a manager can only ever act on their
-- own current step, and only finalizes directly if it's the chain's last
-- step or they're rejecting -- otherwise their approval just advances the
-- chain by one step and touches nothing on the subject table at all.
-- ----------------------------------------------------------------------------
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

  -- Insert the audit row BEFORE the finalize/advance write below, not after.
  -- decide_approval runs as one transaction, and finalizing fires
  -- sync_approval_request() as an AFTER trigger on the same statement,
  -- which deletes this approval_requests row immediately -- inserting the
  -- decision afterwards would try to reference an id that, from this
  -- transaction's point of view, no longer exists in approval_requests,
  -- tripping the foreign key even though `on delete set null` exists for
  -- exactly this row (that action fires for rows that already existed
  -- *before* the delete, not for one inserted after it, within the same
  -- transaction). Inserting first means the FK is satisfied at insert time,
  -- and if the delete happens later in this same transaction, `on delete
  -- set null` correctly nulls this row's reference out afterward. If the
  -- finalize/advance write below fails (someone else already decided),
  -- raising rolls back this insert along with everything else -- no
  -- orphaned decision for a decision that didn't actually take effect.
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

grant execute on function public.decide_approval(public.approval_subject_type, uuid, public.approval_decision_type, text) to authenticated;

-- ----------------------------------------------------------------------------
-- Seed defaults: every existing company gets today's exact behavior
-- reproduced as an explicit 1-step chain, and every future company gets the
-- same via an after-insert trigger on companies.
-- ----------------------------------------------------------------------------
with new_chains as (
  insert into public.approval_chains (company_id, subject_type)
  select c.id, t.subject_type
  from public.companies c
  cross join (
    values
      ('leave_request'::public.approval_subject_type),
      ('expense'::public.approval_subject_type),
      ('offboarding'::public.approval_subject_type),
      ('time_entry'::public.approval_subject_type)
  ) as t (subject_type)
  on conflict (company_id, subject_type) do nothing
  returning id, subject_type
)
insert into public.approval_chain_steps (chain_id, step_order, approver_type)
select
  id,
  1,
  (case subject_type
    when 'leave_request' then 'manager_of_record'
    when 'expense' then 'manager_of_record'
    else 'admin_hr'
  end)::public.approval_step_type
from new_chains;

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

  return new;
end;
$$;

create trigger seed_default_approval_chains
  after insert on public.companies
  for each row execute function public.seed_default_approval_chains();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.approval_chains enable row level security;
alter table public.approval_chain_steps enable row level security;
alter table public.approval_requests enable row level security;
alter table public.approval_decisions enable row level security;

-- approval_chains ------------------------------------------------------------
create policy "super_admin_full_access_approval_chains"
  on public.approval_chains for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_approval_chains"
  on public.approval_chains for select
  using (company_id = public.current_company_id());

create policy "admin_hr_full_access_approval_chains"
  on public.approval_chains for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- approval_chain_steps ---------------------------------------------------------
create policy "super_admin_full_access_approval_chain_steps"
  on public.approval_chain_steps for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_approval_chain_steps"
  on public.approval_chain_steps for select
  using (
    exists (
      select 1 from public.approval_chains
      where id = approval_chain_steps.chain_id and company_id = public.current_company_id()
    )
  );

create policy "admin_hr_full_access_approval_chain_steps"
  on public.approval_chain_steps for all
  using (
    exists (
      select 1 from public.approval_chains
      where id = approval_chain_steps.chain_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  )
  with check (
    exists (
      select 1 from public.approval_chains
      where id = approval_chain_steps.chain_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

-- approval_requests ------------------------------------------------------------
create policy "super_admin_full_access_approval_requests"
  on public.approval_requests for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "employees_view_own_approval_requests"
  on public.approval_requests for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_approval_requests"
  on public.approval_requests for select
  using (
    exists (
      select 1 from public.profiles
      where id = approval_requests.employee_id and manager_id = auth.uid()
    )
  );

create policy "admin_hr_full_access_approval_requests"
  on public.approval_requests for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- Row-level access only; guard_approval_request_updates() above enforces the
-- fine-grained "is it genuinely your turn, by exactly one step" rule.
create policy "managers_advance_reports_approval_requests"
  on public.approval_requests for update
  using (
    exists (
      select 1 from public.profiles
      where id = approval_requests.employee_id and manager_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = approval_requests.employee_id and manager_id = auth.uid()
    )
  );

-- approval_decisions -------------------------------------------------------
-- No update/delete policy for anyone, including admin/hr and super_admin --
-- this is meant to be a tamper-evident log, not an editable table.
create policy "super_admin_can_view_approval_decisions"
  on public.approval_decisions for select
  using (public.is_super_admin());

create policy "employees_view_own_approval_decisions"
  on public.approval_decisions for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_approval_decisions"
  on public.approval_decisions for select
  using (
    exists (
      select 1 from public.profiles
      where id = approval_decisions.employee_id and manager_id = auth.uid()
    )
  );

create policy "admin_hr_can_view_approval_decisions"
  on public.approval_decisions for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "deciders_can_insert_approval_decisions"
  on public.approval_decisions for insert
  with check (
    approver_id = auth.uid()
    and (
      public.is_company_admin_or_hr()
      or public.is_super_admin()
      or exists (
        select 1 from public.profiles
        where id = approval_decisions.employee_id and manager_id = auth.uid()
      )
    )
  );
