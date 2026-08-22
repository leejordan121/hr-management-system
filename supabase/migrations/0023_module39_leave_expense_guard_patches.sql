-- ============================================================================
-- Module 39 follow-up: patch the two guard triggers that had a manager-of-
-- record branch already (Leave, Expenses) so a manager's approve/reject can
-- only finalize the subject when the approval-chain engine (0022) says it's
-- genuinely their turn, and only lets a non-final approval through if it's
-- actually the chain's last step -- otherwise the caller is told to use the
-- approval action, which advances the chain instead of touching this table
-- at all. Offboarding and Time Entries need no changes: their guard
-- triggers have no manager branch to begin with, and admin/hr's existing
-- unconditional override already matches a fixed 1-step admin_hr chain
-- exactly. Every other branch in both functions -- the admin/hr override,
-- the owner/self-service branches, the content-immutability checks -- is
-- byte-for-byte unchanged from 0015/0016.
-- ============================================================================

create or replace function public.guard_leave_request_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  is_manager_of_record boolean;
  v_steps public.approval_step_type[];
  v_current_step_order int;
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
      or new.leave_type_id is distinct from old.leave_type_id
      or new.start_date is distinct from old.start_date
      or new.end_date is distinct from old.end_date
      or new.days_count is distinct from old.days_count
      or new.reason is distinct from old.reason
      or new.attachment_path is distinct from old.attachment_path
    then
      raise exception 'Managers can only approve or reject a request, not edit its details.';
    end if;

    if new.status is distinct from old.status then
      select ar.steps, ar.current_step_order into v_steps, v_current_step_order
      from public.approval_requests ar
      where ar.subject_type = 'leave_request' and ar.subject_id = new.id;

      -- coalesce, not a plain "is null or <> ..." check: indexing an array
      -- out of bounds returns null rather than raising, and "if null then"
      -- is treated as false in plpgsql -- a bare "<> 'manager_of_record'"
      -- comparison would silently fail OPEN (skip the exception) on a null,
      -- instead of failing closed the way a permission gate must.
      if not coalesce(v_steps[v_current_step_order] = 'manager_of_record', false) then
        raise exception 'It is not your turn to approve this request.';
      end if;

      if new.status = 'approved' and v_current_step_order < array_length(v_steps, 1) then
        raise exception 'This request has more approval steps remaining -- use the approval action, not a direct status update.';
      end if;
    end if;

    return new;
  end if;

  if new.employee_id = auth.uid() then
    if old.status <> 'pending' or new.status <> 'cancelled' then
      raise exception 'You can only cancel a request while it is still pending.';
    end if;
    if new.employee_id is distinct from old.employee_id
      or new.company_id is distinct from old.company_id
      or new.leave_type_id is distinct from old.leave_type_id
      or new.start_date is distinct from old.start_date
      or new.end_date is distinct from old.end_date
      or new.days_count is distinct from old.days_count
      or new.reason is distinct from old.reason
      or new.attachment_path is distinct from old.attachment_path
      or new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at
      or new.review_notes is distinct from old.review_notes
    then
      raise exception 'You can only cancel your own request, not edit it.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this leave request.';
end;
$$;

create or replace function public.guard_expense_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  is_manager_of_record boolean;
  v_steps public.approval_step_type[];
  v_current_step_order int;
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

    select ar.steps, ar.current_step_order into v_steps, v_current_step_order
    from public.approval_requests ar
    where ar.subject_type = 'expense' and ar.subject_id = new.id;

    -- coalesce, not a plain "is null or <> ..." check -- see the identical
    -- comment in guard_leave_request_updates() above.
    if not coalesce(v_steps[v_current_step_order] = 'manager_of_record', false) then
      raise exception 'It is not your turn to approve this expense.';
    end if;

    if new.status = 'approved' and v_current_step_order < array_length(v_steps, 1) then
      raise exception 'This expense has more approval steps remaining -- use the approval action, not a direct status update.';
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
