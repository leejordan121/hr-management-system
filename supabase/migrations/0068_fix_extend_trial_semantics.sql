-- "Extend trial 10 days" was computing new Date(Date.now() + 10 days)
-- client-side and writing that absolute timestamp -- i.e. "10 days from
-- the moment you clicked", not "10 days later than whatever the trial
-- currently ends". Found via QA: clicking it moments after a signup
-- barely moved the displayed end date at all, since "now + 10 days" and
-- "trial_ends_at" were already only minutes apart.
--
-- Fix: an atomic, server-side RPC that adds to the *current* value (or to
-- now() if it was never set), so extending is always genuinely additive
-- regardless of when it's clicked, with no client clock involved at all.
create or replace function public.extend_trial_days(p_company_id uuid, p_days int default 10)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only a Super Admin can do that.';
  end if;

  update public.company_subscriptions
    set trial_ends_at = coalesce(trial_ends_at, now()) + (p_days || ' days')::interval
    where company_id = p_company_id;
end;
$$;

grant execute on function public.extend_trial_days(uuid, int) to authenticated;
