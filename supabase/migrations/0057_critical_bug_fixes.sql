-- ============================================================================
-- Fixes for 4 real bugs found during a full-system QA pass:
--
-- 1. Company Profile "Save changes" fails for every company_admin with
--    "record \"new\" has no field \"company_id\"". log_audit_event() has a
--    special case for approval_chain_steps (no company_id column of its
--    own) but never got one for `companies` (also no company_id column --
--    it IS the company, keyed by its own `id`). Every UPDATE on companies
--    hit the generic `coalesce(new.company_id, old.company_id)` branch and
--    errored outright instead of just logging null.
--
-- 2. Employees can never see their own payslip, in any pay run status.
--    employees_view_own_finalized_payslips checks pay run status via a
--    plain subquery on pay_runs -- but pay_runs has no select policy for
--    a plain employee, so that subquery always sees zero rows for them,
--    regardless of the pay run's real status. Same fix pattern already
--    established for this exact class of bug (see 0037's
--    employee_has_asset_assignment): a security definer helper that reads
--    the other table directly, bypassing RLS, so the check isn't gated by
--    a grant the caller was never given.
--
-- 3. Adding a skill throws "infinite recursion detected in policy for
--    relation employee_skills". employees_insert_own_skill (on
--    employee_skills) subqueries skills; employees_view_own_added_skills
--    (on skills, added in 0051) subqueries back into employee_skills.
--    Same fix pattern as #2 and as 0037's original asset-assignment
--    recursion fix: break the cycle with a security definer helper.
--
-- 4. Any employee can create a performance review for any other employee
--    in the company by simply setting reviewer_id = auth.uid() --
--    reviewer_insert_own_reviews never checks that the reviewer is
--    actually the target employee's manager. Goals' equivalent insert
--    policy (users_can_create_goals) already has this exact check; this
--    brings performance_reviews in line with it.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Fix 1: companies
-- ----------------------------------------------------------------------------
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

  -- approval_chain_steps and companies have no company_id column of their
  -- own -- approval_chain_steps resolves it via the parent chain;
  -- companies IS the company, so its own id is the company_id.
  if TG_TABLE_NAME = 'approval_chain_steps' then
    select company_id into v_company_id from public.approval_chains
    where id = coalesce(new.chain_id, old.chain_id);
  elsif TG_TABLE_NAME = 'companies' then
    v_company_id := coalesce(new.id, old.id);
  else
    v_company_id := coalesce(new.company_id, old.company_id);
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

-- ----------------------------------------------------------------------------
-- Fix 2: payslips / payslip_items visible to the owning employee
-- ----------------------------------------------------------------------------
create or replace function public.pay_run_is_not_draft(p_pay_run_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select status <> 'draft' from public.pay_runs where id = p_pay_run_id;
$$;

drop policy if exists "employees_view_own_finalized_payslips" on public.payslips;
create policy "employees_view_own_finalized_payslips"
  on public.payslips for select
  using (
    employee_id = auth.uid()
    and public.pay_run_is_not_draft(payslips.pay_run_id)
  );

drop policy if exists "employees_view_own_finalized_payslip_items" on public.payslip_items;
create policy "employees_view_own_finalized_payslip_items"
  on public.payslip_items for select
  using (
    exists (
      select 1 from public.payslips p
      where p.id = payslip_items.payslip_id
        and p.employee_id = auth.uid()
        and public.pay_run_is_not_draft(p.pay_run_id)
    )
  );

-- ----------------------------------------------------------------------------
-- Fix 3: adding a skill (skills <-> employee_skills RLS recursion)
-- ----------------------------------------------------------------------------
create or replace function public.employee_has_skill(p_skill_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.employee_skills
    where skill_id = p_skill_id and employee_id = p_employee_id
  );
$$;

drop policy if exists "employees_view_own_added_skills" on public.skills;
create policy "employees_view_own_added_skills"
  on public.skills for select
  using (public.employee_has_skill(skills.id, auth.uid()));

-- ----------------------------------------------------------------------------
-- Fix 4: a manager can only create a performance review for their own
-- direct report, matching Goals' users_can_create_goals check.
-- ----------------------------------------------------------------------------
drop policy if exists "reviewer_insert_own_reviews" on public.performance_reviews;
create policy "reviewer_insert_own_reviews"
  on public.performance_reviews for insert
  with check (
    company_id = public.current_company_id()
    and reviewer_id = auth.uid()
    and exists (
      select 1 from public.profiles
      where id = performance_reviews.employee_id and manager_id = auth.uid()
    )
  );
