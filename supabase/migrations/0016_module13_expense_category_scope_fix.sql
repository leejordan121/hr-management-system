-- ============================================================================
-- Module 13 fix, round 2: 0014 pinned employee_id/company_id as immutable
-- on an employee's own expense updates, but left an identical gap open for
-- category_id -- neither employees_insert_own_expenses nor the updated
-- employees_update_own_draft_or_submitted_expenses (nor
-- guard_expense_updates' draft branch) verified that category_id actually
-- belongs to the expense's own company. The FK on expenses.category_id
-- only requires the row exist in expense_categories, not that it match
-- company_id. Exploiting this needs a category_id UUID from another
-- tenant, which normal category-list RLS doesn't expose -- but the guard
-- should still refuse it outright rather than relying on that UUID being
-- hard to find.
-- ============================================================================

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

    if new.category_id is distinct from old.category_id
      and not exists (
        select 1 from public.expense_categories ec
        where ec.id = new.category_id and ec.company_id = new.company_id
      )
    then
      raise exception 'That category is not available for this company.';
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

    raise exception 'You cannot edit this expense once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this expense.';
end;
$$;

drop policy if exists "employees_insert_own_expenses" on public.expenses;

create policy "employees_insert_own_expenses"
  on public.expenses for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
    and exists (
      select 1 from public.expense_categories ec
      where ec.id = expenses.category_id and ec.company_id = expenses.company_id
    )
  );

drop policy if exists "employees_update_own_draft_or_submitted_expenses" on public.expenses;

create policy "employees_update_own_draft_or_submitted_expenses"
  on public.expenses for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted'))
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and exists (
      select 1 from public.expense_categories ec
      where ec.id = expenses.category_id and ec.company_id = expenses.company_id
    )
  );
