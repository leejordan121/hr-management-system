-- QA found: after adding "withdraw a rejected item back to draft" to the
-- Expenses/Time Entries/Benefit Claims app code (allowing the app-level
-- status check to pass), the actual UPDATE silently affected zero rows --
-- no error, toast said success, but the row never changed. Root cause:
-- both the RLS policy's USING clause AND each table's guard_*_updates()
-- trigger (a security definer defense-in-depth check that runs
-- independently of RLS) still only permitted touching a row whose
-- *current* status was 'draft' or 'submitted' -- a 'rejected' row was
-- invisible to the UPDATE's WHERE match entirely, which Postgres/PostgREST
-- reports as a successful zero-row update, not an error. Both layers must
-- agree for the withdraw to actually take effect, so both are fixed here.

-- ----------------------------------------------------------------------------
-- Expenses
-- ----------------------------------------------------------------------------
create or replace function public.guard_expense_updates()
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

  select exists (
    select 1 from public.profiles
    where id = new.employee_id and manager_id = auth.uid()
  ) into is_manager_of_record;

  if is_manager_of_record then
    if new.employee_id is distinct from old.employee_id
      or new.company_id is distinct from old.company_id
      or new.category_id is distinct from old.category_id
      or new.amount is distinct from old.amount
      or new.expense_date is distinct from old.expense_date
      or new.description is distinct from old.description
      or new.receipt_path is distinct from old.receipt_path
    then
      raise exception 'Managers can only approve or reject an expense, not edit its details.';
    end if;
    if old.status <> 'submitted' or new.status not in ('approved', 'rejected') then
      raise exception 'You can only approve or reject a submitted expense.';
    end if;
    return new;
  end if;

  if new.employee_id = auth.uid() then
    if new.employee_id is distinct from old.employee_id or new.company_id is distinct from old.company_id then
      raise exception 'You cannot change the employee or company on an expense.';
    end if;

    if old.status = 'draft' then
      if new.status not in ('draft', 'submitted') then
        raise exception 'You can only submit a draft expense, not set another status.';
      end if;
      return new;
    end if;

    if old.status = 'submitted' then
      if new.status <> 'draft'
        or new.category_id is distinct from old.category_id
        or new.amount is distinct from old.amount
        or new.expense_date is distinct from old.expense_date
        or new.description is distinct from old.description
        or new.receipt_path is distinct from old.receipt_path
      then
        raise exception 'You can only withdraw a submitted expense back to draft.';
      end if;
      return new;
    end if;

    if old.status = 'rejected' then
      if new.status <> 'draft'
        or new.category_id is distinct from old.category_id
        or new.amount is distinct from old.amount
        or new.expense_date is distinct from old.expense_date
        or new.description is distinct from old.description
        or new.receipt_path is distinct from old.receipt_path
      then
        raise exception 'You can only withdraw a rejected expense back to draft.';
      end if;
      return new;
    end if;

    raise exception 'You cannot edit this expense once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this expense.';
end;
$$;

drop policy if exists "employees_update_own_draft_or_submitted_expenses" on public.expenses;

create policy "employees_update_own_draft_or_submitted_expenses"
  on public.expenses for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted', 'rejected'))
  with check (employee_id = auth.uid() and company_id = public.current_company_id());

-- ----------------------------------------------------------------------------
-- Time Entries
-- ----------------------------------------------------------------------------
create or replace function public.guard_time_entry_updates()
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
        raise exception 'You can only submit a draft time entry, not set another status.';
      end if;
      return new;
    end if;

    if old.status = 'submitted' then
      if new.status <> 'draft'
        or new.task_id is distinct from old.task_id
        or new.entry_date is distinct from old.entry_date
        or new.hours is distinct from old.hours
        or new.description is distinct from old.description
      then
        raise exception 'You can only withdraw a submitted time entry back to draft.';
      end if;
      return new;
    end if;

    if old.status = 'rejected' then
      if new.status <> 'draft'
        or new.task_id is distinct from old.task_id
        or new.entry_date is distinct from old.entry_date
        or new.hours is distinct from old.hours
        or new.description is distinct from old.description
      then
        raise exception 'You can only withdraw a rejected time entry back to draft.';
      end if;
      return new;
    end if;

    raise exception 'You cannot edit this time entry once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this time entry.';
end;
$$;

drop policy if exists "employees_update_own_draft_or_submitted_time_entries" on public.time_entries;

create policy "employees_update_own_draft_or_submitted_time_entries"
  on public.time_entries for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted', 'rejected'))
  with check (employee_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Benefit Claims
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

    if old.status = 'rejected' then
      if new.status <> 'draft'
        or new.enrollment_id is distinct from old.enrollment_id
        or new.amount is distinct from old.amount
        or new.claim_date is distinct from old.claim_date
        or new.description is distinct from old.description
      then
        raise exception 'You can only withdraw a rejected claim back to draft.';
      end if;
      return new;
    end if;

    raise exception 'You cannot edit this claim once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this claim.';
end;
$$;

drop policy if exists "employees_update_own_draft_or_submitted_benefit_claims" on public.benefit_claims;

create policy "employees_update_own_draft_or_submitted_benefit_claims"
  on public.benefit_claims for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted', 'rejected'))
  with check (employee_id = auth.uid() and company_id = public.current_company_id());
