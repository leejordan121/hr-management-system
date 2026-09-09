-- ============================================================================
-- Fix: log_audit_event() crashes the calling transaction whenever it can't
-- resolve a non-null company_id, instead of just skipping that log entry.
-- audit_logs.company_id is NOT NULL (0027_module40_audit_logs.sql), so any
-- insert with a null company_id fails outright -- and that failure aborts
-- whatever real operation triggered it, not just the logging.
--
-- Two known, previously undiagnosed-in-code symptoms of this, both fixed by
-- the same guard:
--
-- 1. Deleting a company: cascading deletes can remove an
--    approval_chain_steps row's parent approval_chains row before that
--    step's own AFTER DELETE trigger fires. The trigger's company_id
--    lookup for approval_chain_steps goes through the parent chain
--    (steps have no company_id column of their own), so if the parent is
--    already gone, the lookup returns null -- and the insert into
--    audit_logs then fails with "null value in column company_id",
--    aborting the entire company deletion.
--
-- 2. Promoting a company-less profile to super_admin (or any UPDATE on a
--    profile with company_id null on both sides): v_company_id :=
--    coalesce(new.company_id, old.company_id) is null, same failure. There
--    is currently no way to provision a new super_admin account at all
--    because of this -- the one existing super_admin predates this bug or
--    was set some other way.
--
-- Fix: when v_company_id can't be resolved, skip the audit_logs insert
-- entirely (this is not a data loss concern -- audit_logs is fundamentally
-- a per-company activity feed; an action with no resolvable company simply
-- has nothing meaningful to file there) rather than letting a NOT NULL
-- violation propagate up and abort the real operation. Every other line of
-- log_audit_event() is unchanged.
-- ============================================================================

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

  if TG_TABLE_NAME = 'approval_chain_steps' then
    select company_id into v_company_id from public.approval_chains
    where id = coalesce(new.chain_id, old.chain_id);
  else
    v_company_id := coalesce(new.company_id, old.company_id);
  end if;

  -- Nothing resolvable to attribute this entry to -- skip logging rather
  -- than aborting the real operation with a NOT NULL violation. This is
  -- the actual fix; everything else in this function is unchanged from
  -- 0027_module40_audit_logs.sql.
  if v_company_id is null then
    return coalesce(new, old);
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
