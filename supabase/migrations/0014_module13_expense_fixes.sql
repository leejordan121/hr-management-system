-- ============================================================================
-- Module 13 fix: an employee updating their own draft/submitted expense
-- (guard_expense_updates' self-service branches, and the RLS policy backing
-- them) never pinned employee_id/company_id as immutable, unlike the
-- manager-of-record branch just above it, which already checks both. No
-- shipped Server Action ever sends those fields in an update payload, so
-- this was unreachable through the app itself -- but a direct authenticated
-- REST/JS API call using the user's own session could otherwise move their
-- own expense into another tenant's id space. Closing the same gap the
-- manager branch already closes.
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

drop policy if exists "employees_update_own_draft_or_submitted_expenses" on public.expenses;

create policy "employees_update_own_draft_or_submitted_expenses"
  on public.expenses for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted'))
  with check (employee_id = auth.uid() and company_id = public.current_company_id());
