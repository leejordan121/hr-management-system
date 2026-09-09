-- Module 41 follow-up: surface a "why" for get_login_lockout_state()'s
-- recent_failures count so the login form can warn users before they're
-- actually locked out, instead of the lockout message appearing with no
-- warning on the attempt that trips it. Return shape changes (new output
-- column), so the function must be dropped and recreated rather than
-- create-or-replace'd.

drop function if exists public.get_login_lockout_state(text);

create function public.get_login_lockout_state(p_email text)
returns table(locked boolean, locked_until timestamptz, recent_failures int)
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
    return query select false, null::timestamptz, 0;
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
    return query select true, v_last_failure_at + v_lockout_duration, v_recent_failures;
  else
    return query select false, null::timestamptz, v_recent_failures;
  end if;
end;
$$;

grant execute on function public.get_login_lockout_state(text) to anon, authenticated;
