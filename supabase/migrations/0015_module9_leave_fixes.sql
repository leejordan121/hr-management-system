-- ============================================================================
-- Module 9 fix: same class of tenant-isolation gap that 0014 closed for
-- Expenses (guard_expense_updates was written by copy-pasting
-- guard_leave_request_updates -- see 0012's header comment -- so the
-- original had the identical gap: the self-service branch never pinned
-- employee_id/company_id, and employees_update_own_pending_leave_requests'
-- with check only verified employee_id, not company_id. Also closing the
-- equivalent insert-time gap: employees_insert_own_leave_requests never
-- verified leave_type_id belongs to the same company as the request.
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

drop policy if exists "employees_update_own_pending_leave_requests" on public.leave_requests;

create policy "employees_update_own_pending_leave_requests"
  on public.leave_requests for update
  using (employee_id = auth.uid() and status = 'pending')
  with check (employee_id = auth.uid() and company_id = public.current_company_id());

drop policy if exists "employees_insert_own_leave_requests" on public.leave_requests;

create policy "employees_insert_own_leave_requests"
  on public.leave_requests for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status = 'pending'
    and exists (
      select 1 from public.leave_types lt
      where lt.id = leave_requests.leave_type_id and lt.company_id = leave_requests.company_id
    )
  );
