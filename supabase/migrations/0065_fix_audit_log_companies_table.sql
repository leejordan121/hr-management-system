-- QA found: updating a company (deactivate/reactivate, or saving its
-- profile) crashed with `record "new" has no field "company_id"`.
-- log_audit_event_on_update has been attached to public.companies since
-- 0027_module40_audit_logs.sql, but the function's generic branch always
-- did `coalesce(new.company_id, old.company_id)` -- companies has no such
-- column at all (a company doesn't belong to itself; its own identity is
-- `id`), so that assignment fails outright, not just resolves to null.
-- This predates this session's other audit-log fixes and simply never
-- got exercised until now: company creation only fires the (unaffected)
-- insert path implicitly skipped for this table, and no update to a
-- company's own row had been tested end-to-end before.
--
-- Fix: special-case companies the same way approval_chain_steps already
-- is -- its own id is the company_id for audit-log purposes.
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
  elsif TG_TABLE_NAME = 'companies' then
    v_company_id := coalesce(new.id, old.id);
  else
    v_company_id := coalesce(new.company_id, old.company_id);
  end if;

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
