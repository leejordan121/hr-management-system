-- Module 44 (Subscription System), first pass: a 10-day free trial per
-- company that pauses everyone's write access once it expires with no
-- payment on file. Real payment (PayPal) is a separate, later pass -- for
-- now the only way any company becomes paid-active is a super-admin
-- manual override, which this migration also sets up RLS for.
--
-- Design notes (see plan for the full reasoning):
-- - No cron anywhere. "Blocked" is always computed live from `status` and
--   `trial_ends_at`, matching this codebase's existing convention for
--   time-based state (e.g. payroll cutoff days).
-- - `trial_ends_at` starts null and is stamped lazily on first gate check
--   post-signup, not at row-creation, so an unconfirmed account sitting in
--   an inbox doesn't burn trial time before anyone ever logs in.
-- - Every company gets a row automatically via an `after insert on
--   companies` trigger (mirroring `seed_default_approval_chains`), not
--   via application code -- so self-serve signup, the SKIP_EMAIL_
--   VERIFICATION QA path, and super-admin's own company-creation flow all
--   get one for free with no risk of a company existing without one.

create type public.subscription_status as enum ('trialing', 'active', 'paused');

create table public.company_subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies (id) on delete cascade,
  plan text not null default 'starter'
    check (plan in ('starter', 'business', 'professional', 'enterprise')),
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.company_subscriptions
  for each row execute function public.set_updated_at();

alter table public.company_subscriptions enable row level security;

create policy "super_admin_full_access_company_subscriptions"
  on public.company_subscriptions for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_view_own_company_subscription"
  on public.company_subscriptions for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- Reuse the existing tamper-evident audit trigger (0027_module40_audit_logs.sql)
-- so a super-admin marking a company active/paused leaves a real record --
-- right now that's the only way any company ever becomes paid.
create trigger log_audit_event_on_insert after insert on public.company_subscriptions
  for each row execute function public.log_audit_event();
create trigger log_audit_event_on_update after update on public.company_subscriptions
  for each row execute function public.log_audit_event();
create trigger log_audit_event_on_delete after delete on public.company_subscriptions
  for each row execute function public.log_audit_event();

-- ----------------------------------------------------------------------------
-- Auto-create a subscription row for every company, present and future.
-- ----------------------------------------------------------------------------
create or replace function public.seed_company_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.company_subscriptions (company_id, status)
  values (new.id, 'trialing')
  on conflict (company_id) do nothing;
  return new;
end;
$$;

create trigger seed_company_subscription
  after insert on public.companies
  for each row execute function public.seed_company_subscription();

-- Grandfather every company that already exists today as paid/active --
-- only companies created from now on go through the trial. Runs after the
-- trigger above so it also catches anything inserted between authoring
-- this migration and it actually running.
insert into public.company_subscriptions (company_id, plan, status)
select id, 'business', 'active' from public.companies
on conflict (company_id) do nothing;

-- ----------------------------------------------------------------------------
-- Gate state: the one RPC everything else (proxy, require-company-admin-or-hr,
-- the billing page) reads from. Security definer so it works identically for
-- every role without needing a client-visible join (a PostgREST embed would
-- need a SELECT policy open to manager/employee too, which would defeat the
-- point of the gate for exactly the roles it's meant to lock out).
-- ----------------------------------------------------------------------------
create or replace function public.get_gate_state()
returns table (
  role public.user_role,
  blocked boolean,
  status public.subscription_status,
  trial_ends_at timestamptz,
  plan text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_role public.user_role;
  v_sub record;
begin
  select p.company_id, p.role into v_company_id, v_role
  from public.profiles p where p.id = auth.uid();

  if v_role is null then
    return; -- no profile yet (e.g. mid-signup, or not authenticated)
  end if;

  if v_role = 'super_admin' then
    return query select v_role, false, null::public.subscription_status, null::timestamptz, null::text;
    return;
  end if;

  select * into v_sub from public.company_subscriptions where company_id = v_company_id;
  if v_sub is null then
    -- Fail open: never block on a missing row. Load-bearing for the
    -- grandfathering backfill race and any future company-creation path.
    return query select v_role, false, null::public.subscription_status, null::timestamptz, null::text;
    return;
  end if;

  -- Lazy trial start: the clock begins on first gate check after the
  -- account is actually usable, not at signup (which could be days before
  -- a confirmation email gets clicked).
  if v_sub.status = 'trialing' and v_sub.trial_ends_at is null then
    update public.company_subscriptions
      set trial_ends_at = now() + interval '10 days'
      where company_id = v_company_id
      returning * into v_sub;
  end if;

  return query select
    v_role,
    (v_sub.status = 'paused') or (v_sub.status = 'trialing' and v_sub.trial_ends_at < now()),
    v_sub.status,
    v_sub.trial_ends_at,
    v_sub.plan;
end;
$$;

grant execute on function public.get_gate_state() to authenticated;

-- ----------------------------------------------------------------------------
-- Write enforcement: block INSERT/UPDATE/DELETE on every company-scoped
-- table once a company is paused/trial-expired. SELECT is never touched, so
-- "export your data" keeps working. service_role, anon, and no-JWT callers
-- (migrations, dashboard SQL) always pass through -- this only constrains
-- real end-user requests.
-- ----------------------------------------------------------------------------
create or replace function public.guard_subscription_paused()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_blocked boolean;
begin
  if auth.role() is distinct from 'authenticated' then
    return coalesce(new, old);
  end if;

  v_company_id := coalesce(new.company_id, old.company_id);
  if v_company_id is null then
    return coalesce(new, old);
  end if;

  select (status = 'paused') or (status = 'trialing' and trial_ends_at < now())
    into v_blocked
    from public.company_subscriptions where company_id = v_company_id;

  if coalesce(v_blocked, false) then
    raise exception 'Your company''s subscription needs attention. Contact your HR or company admin to restore access.';
  end if;
  return coalesce(new, old);
end;
$$;

-- Variant for tables that scope to a company only through a parent row (no
-- company_id column of their own) -- resolves it via one join, parameterized
-- so the same function covers all of them.
create or replace function public.guard_subscription_paused_via_parent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_company_id uuid;
  v_blocked boolean;
begin
  if auth.role() is distinct from 'authenticated' then
    return coalesce(new, old);
  end if;

  v_id := (to_jsonb(coalesce(new, old)) ->> tg_argv[1])::uuid;
  if v_id is null then
    return coalesce(new, old);
  end if;

  execute format('select company_id from public.%I where id = $1', tg_argv[0])
    into v_company_id using v_id;
  if v_company_id is null then
    return coalesce(new, old);
  end if;

  select (status = 'paused') or (status = 'trialing' and trial_ends_at < now())
    into v_blocked
    from public.company_subscriptions where company_id = v_company_id;

  if coalesce(v_blocked, false) then
    raise exception 'Your company''s subscription needs attention. Contact your HR or company admin to restore access.';
  end if;
  return coalesce(new, old);
end;
$$;

-- Attach to every table with its own company_id column, except: identity
-- tables (companies, profiles), this table itself, and system/log tables
-- that must keep working regardless of subscription state (audit_logs,
-- login_history are append-only-by-design elsewhere in this app;
-- notifications/notification_preferences are harmless either way and
-- blocking them buys nothing).
do $$
declare
  t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tbl
      on tbl.table_schema = c.table_schema and tbl.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'company_id'
      and tbl.table_type = 'BASE TABLE'
      and c.table_name not in (
        'companies', 'profiles', 'company_subscriptions',
        'audit_logs', 'login_history', 'notifications', 'notification_preferences'
      )
  loop
    execute format(
      'drop trigger if exists guard_subscription_paused on public.%I', t);
    execute format(
      'create trigger guard_subscription_paused before insert or update or delete
       on public.%I for each row execute function public.guard_subscription_paused()',
      t);
  end loop;
end $$;

-- Tables that scope to a company only via a parent row -- verified by
-- reading every create table body, not guessed from naming.
create trigger guard_subscription_paused before insert or update or delete
  on public.asset_assignments for each row
  execute function public.guard_subscription_paused_via_parent('profiles', 'employee_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.benefit_enrollments for each row
  execute function public.guard_subscription_paused_via_parent('profiles', 'employee_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.employee_skills for each row
  execute function public.guard_subscription_paused_via_parent('profiles', 'employee_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.employee_training for each row
  execute function public.guard_subscription_paused_via_parent('profiles', 'employee_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.policy_acknowledgments for each row
  execute function public.guard_subscription_paused_via_parent('profiles', 'employee_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.project_members for each row
  execute function public.guard_subscription_paused_via_parent('profiles', 'employee_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.helpdesk_ticket_messages for each row
  execute function public.guard_subscription_paused_via_parent('helpdesk_tickets', 'ticket_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.approval_chain_steps for each row
  execute function public.guard_subscription_paused_via_parent('approval_chains', 'chain_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.loan_installments for each row
  execute function public.guard_subscription_paused_via_parent('employee_loans', 'loan_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.payslip_items for each row
  execute function public.guard_subscription_paused_via_parent('payslips', 'payslip_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.performance_review_ratings for each row
  execute function public.guard_subscription_paused_via_parent('performance_reviews', 'review_id');
create trigger guard_subscription_paused before insert or update or delete
  on public.salary_structure_items for each row
  execute function public.guard_subscription_paused_via_parent('salary_structures', 'salary_structure_id');
