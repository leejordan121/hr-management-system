-- ============================================================================
-- Plan employee-count limits & crossing log
-- Each plan (starter/business/professional/enterprise) has a per-employee
-- pricing tier with an included-headcount limit (see /pricing). This logs
-- the exact date a company's active headcount first exceeds its CURRENT
-- plan's limit, so billing can be moved to the next tier from that date --
-- not reconstructed retroactively from data that can change (an employee
-- who later leaves), but tracked going forward from a real event.
--
-- Deliberately logs ONCE per (company, plan): the unique constraint below
-- plus `on conflict do nothing` means only the FIRST crossing for a given
-- plan is recorded. If headcount dips back under the limit and crosses
-- again while still on the same plan, that's not logged again -- the
-- billing-relevant fact is "they exceeded this plan's limit at all,"
-- not every subsequent fluctuation. Upgrading to a higher plan and later
-- crossing THAT plan's limit logs a fresh row, since (company_id, plan)
-- differs.
-- ============================================================================

create table public.plan_limit_crossings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  plan text not null,
  employee_count int not null,
  employee_limit int not null,
  crossed_at timestamptz not null default now(),
  unique (company_id, plan)
);

create index plan_limit_crossings_company_id_idx on public.plan_limit_crossings (company_id);

-- ----------------------------------------------------------------------------
-- RLS -- super-admin only. This is a billing-decision record, not something
-- a company's own admin/hr needs to see (their own upgrade prompt, if any,
-- is a separate concern from this internal crossing log).
-- ----------------------------------------------------------------------------
alter table public.plan_limit_crossings enable row level security;

create policy "super_admin_full_access_plan_limit_crossings"
  on public.plan_limit_crossings for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Trigger function -- fired from BOTH public.profiles (headcount changes)
-- and public.company_subscriptions (plan changes), since both tables have
-- their own company_id column and either kind of change can newly put a
-- company over its plan's limit.
-- ----------------------------------------------------------------------------
create or replace function public.check_plan_limit_crossing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_plan text;
  v_limit int;
  v_count int;
begin
  v_company_id := coalesce(new.company_id, old.company_id);
  if v_company_id is null then
    return coalesce(new, old);
  end if;

  select plan into v_plan from public.company_subscriptions where company_id = v_company_id;
  if v_plan is null then
    return coalesce(new, old);
  end if;

  -- Matches PAYROLL_ELIGIBLE_STATUSES (src/lib/types/payroll.ts) -- the
  -- same "counts as a real, currently-employed seat" definition already
  -- used for payroll eligibility, applied here for billing headcount too.
  v_limit := case v_plan
    when 'starter' then 20
    when 'business' then 100
    when 'professional' then 500
    else null -- enterprise: unlimited, never crosses
  end;

  if v_limit is null then
    return coalesce(new, old);
  end if;

  select count(*) into v_count
  from public.profiles
  where company_id = v_company_id
    and employee_status in ('active', 'probation', 'on_leave');

  if v_count > v_limit then
    insert into public.plan_limit_crossings (company_id, plan, employee_count, employee_limit)
    values (v_company_id, v_plan, v_count, v_limit)
    on conflict (company_id, plan) do nothing;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger check_plan_limit_crossing_on_profile_insert
  after insert on public.profiles
  for each row execute function public.check_plan_limit_crossing();

create trigger check_plan_limit_crossing_on_profile_update
  after update on public.profiles
  for each row
  when (old.employee_status is distinct from new.employee_status or old.company_id is distinct from new.company_id)
  execute function public.check_plan_limit_crossing();

create trigger check_plan_limit_crossing_on_profile_delete
  after delete on public.profiles
  for each row execute function public.check_plan_limit_crossing();

create trigger check_plan_limit_crossing_on_plan_change
  after update on public.company_subscriptions
  for each row
  when (old.plan is distinct from new.plan)
  execute function public.check_plan_limit_crossing();
