-- ============================================================================
-- Module 41: Authentication & Security Hardening -- login history +
-- account lockout.
--
-- Login history is its own table, NOT a reuse of audit_logs
-- (0027_module40_audit_logs.sql): audit_logs is 100% driven by triggers on
-- public.* table mutations, and a login attempt touches no public table at
-- all -- there is nothing for a trigger to fire on. This table follows the
-- exact same shape/conventions as audit_logs anyway (append-only,
-- tamper-evident, denormalized actor fields, security-definer-only writes)
-- so the two mechanisms feel like one family even though they're separate.
--
-- Account lockout deliberately has NO mutable counter/flag anywhere (not on
-- profiles, not in a dedicated table). It's derived purely by counting
-- login_history rows in get_login_lockout_state() below. Reasoning: the
-- lockout check runs *before* signInWithPassword, i.e. pre-authentication,
-- where auth.uid() is null -- no "own row" RLS policy could ever let an
-- anonymous caller touch a counter column anyway, so a mutable counter
-- would need this same security-definer-RPC indirection regardless of
-- where it lived. Counting append-only rows is race-free by construction
-- (each attempt is an independent insert, never a read-modify-write) and
-- self-resetting (a success row is naturally the new boundary for "failures
-- since last success" -- no explicit reset step to forget). It also means a
-- bad password and a bad MFA code both count toward the same lockout, at no
-- extra cost. Thresholds (5 attempts / 15-minute window / 15-minute
-- lockout) are hardcoded constants -- no per-company configuration, same
-- fixed-policy posture as the password-policy decision in this module.
-- ============================================================================

create table public.login_history (
  id uuid primary key default gen_random_uuid(),
  -- Nullable: an attempt against an email with no matching profile (typo,
  -- credential-stuffing probe, etc.) still gets recorded for security
  -- visibility, but has no actor/company to attribute it to.
  company_id uuid references public.companies (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  attempted_email text not null,
  -- Denormalized (same reasoning as audit_logs.actor_name) so history
  -- survives the actor's profile being deleted later.
  actor_name text,
  success boolean not null,
  failure_reason text,
  ip_address text,
  user_agent text,
  browser text,
  os text,
  device_type text,
  created_at timestamptz not null default now()
);

create index login_history_actor_id_created_at_idx on public.login_history (actor_id, created_at desc);
create index login_history_company_id_created_at_idx on public.login_history (company_id, created_at desc);
create index login_history_email_created_at_idx on public.login_history (lower(attempted_email), created_at desc);

-- No set_updated_at trigger -- this table is append-only, never updated.

alter table public.login_history enable row level security;

create policy "users_can_view_own_login_history"
  on public.login_history for select
  using (actor_id = auth.uid());

create policy "admin_hr_can_view_company_login_history"
  on public.login_history for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "super_admin_can_view_login_history"
  on public.login_history for select
  using (public.is_super_admin());

-- No insert/update/delete policy for any role, including admin/hr -- every
-- write goes exclusively through record_login_attempt() below, which is
-- security definer and so bypasses RLS entirely (same pattern as
-- log_audit_event()). This makes login history genuinely tamper-evident
-- even from company_admin/hr, and it's also what lets an unauthenticated
-- caller (mid-login, before any session exists) write an attempt row at
-- all -- a plain RLS insert policy could never grant that safely.

create or replace function public.record_login_attempt(
  p_email text,
  p_success boolean,
  p_failure_reason text,
  p_ip text,
  p_user_agent text,
  p_browser text,
  p_os text,
  p_device_type text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile record;
begin
  select id, company_id, full_name into v_profile
  from public.profiles where lower(email) = lower(p_email);

  insert into public.login_history
    (company_id, actor_id, attempted_email, actor_name, success, failure_reason,
     ip_address, user_agent, browser, os, device_type)
  values
    (v_profile.company_id, v_profile.id, p_email, v_profile.full_name, p_success, p_failure_reason,
     p_ip, p_user_agent, p_browser, p_os, p_device_type);
end;
$$;

grant execute on function public.record_login_attempt(text, boolean, text, text, text, text, text, text)
  to anon, authenticated;

create or replace function public.get_login_lockout_state(p_email text)
returns table(locked boolean, locked_until timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile_id uuid;
  v_last_success timestamptz;
  v_recent_failures int;
  v_last_failure_at timestamptz;
  v_max_attempts constant int := 5;
  v_window constant interval := '15 minutes';
  v_lockout_duration constant interval := '15 minutes';
begin
  select id into v_profile_id from public.profiles where lower(email) = lower(p_email);

  if v_profile_id is null then
    return query select false, null::timestamptz;
    return;
  end if;

  select max(created_at) into v_last_success
  from public.login_history
  where actor_id = v_profile_id and success = true;

  select count(*), max(created_at) into v_recent_failures, v_last_failure_at
  from public.login_history
  where actor_id = v_profile_id
    and success = false
    and created_at > coalesce(v_last_success, 'epoch'::timestamptz)
    and created_at > now() - v_window;

  if v_recent_failures >= v_max_attempts and v_last_failure_at > now() - v_lockout_duration then
    return query select true, v_last_failure_at + v_lockout_duration;
  else
    return query select false, null::timestamptz;
  end if;
end;
$$;

grant execute on function public.get_login_lockout_state(text) to anon, authenticated;
