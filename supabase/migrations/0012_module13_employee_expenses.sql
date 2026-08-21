-- ============================================================================
-- Module 13: Employee Expenses
-- Company-configurable expense categories, plus a draft -> submitted ->
-- approved/rejected -> paid workflow. The spec's "Employee -> Manager ->
-- Finance" chain collapses to the same single-stage reviewer model as Leave
-- (manager-of-record, or company admin/HR) -- there's no distinct "Finance"
-- role in this system's user_role enum, and inventing one is Module 37/38
-- (Role & Permission Management) territory, not this module's job.
-- ============================================================================

create type public.expense_status as enum ('draft', 'submitted', 'approved', 'rejected', 'paid');

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name)
);

create index expense_categories_company_id_idx on public.expense_categories (company_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.expense_categories (id) on delete restrict,
  amount numeric(10, 2) not null check (amount > 0),
  expense_date date not null,
  description text,
  receipt_path text,
  status public.expense_status not null default 'draft',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expenses_company_id_idx on public.expenses (company_id);
create index expenses_employee_id_idx on public.expenses (employee_id);
create index expenses_status_idx on public.expenses (status);

create trigger set_updated_at before update on public.expense_categories
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard on expenses updates -- same pattern as
-- guard_leave_request_updates: RLS row policies gate which rows a manager
-- or the owner can touch, not which columns, and the state machine (who can
-- move a row from which status to which) can't be expressed by row policies
-- at all.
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

create trigger guard_expense_updates
  before update on public.expenses
  for each row execute function public.guard_expense_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;

-- expense_categories ---------------------------------------------------------
create policy "super_admin_full_access_expense_categories"
  on public.expense_categories for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_expense_categories"
  on public.expense_categories for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_expense_categories"
  on public.expense_categories for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_expense_categories"
  on public.expense_categories for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_expense_categories"
  on public.expense_categories for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- expenses --------------------------------------------------------------------
create policy "super_admin_full_access_expenses"
  on public.expenses for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "employees_view_own_expenses"
  on public.expenses for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_expenses"
  on public.expenses for select
  using (
    exists (
      select 1 from public.profiles
      where id = expenses.employee_id and manager_id = auth.uid()
    )
  );

create policy "admin_hr_full_access_expenses"
  on public.expenses for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_insert_own_expenses"
  on public.expenses for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
  );

create policy "employees_update_own_draft_or_submitted_expenses"
  on public.expenses for update
  using (employee_id = auth.uid() and status in ('draft', 'submitted'))
  with check (employee_id = auth.uid());

create policy "managers_update_reports_expenses"
  on public.expenses for update
  using (
    exists (
      select 1 from public.profiles
      where id = expenses.employee_id and manager_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = expenses.employee_id and manager_id = auth.uid()
    )
  );

create policy "employees_delete_own_draft_expenses"
  on public.expenses for delete
  using (employee_id = auth.uid() and status = 'draft');

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<employee_id>/<file>.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('expense-receipts', 'expense-receipts', false)
on conflict (id) do nothing;

create policy "employees_can_upload_own_expense_receipts"
  on storage.objects for insert
  with check (
    bucket_id = 'expense-receipts'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "employees_can_read_own_expense_receipts"
  on storage.objects for select
  using (
    bucket_id = 'expense-receipts'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "employees_can_delete_own_expense_receipts"
  on storage.objects for delete
  using (
    bucket_id = 'expense-receipts'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "managers_can_read_reports_expense_receipts"
  on storage.objects for select
  using (
    bucket_id = 'expense-receipts'
    and exists (
      select 1 from public.expenses e
      join public.profiles p on p.id = e.employee_id
      where e.receipt_path = storage.objects.name
        and p.manager_id = auth.uid()
    )
  );

create policy "admin_hr_can_manage_expense_receipts_storage"
  on storage.objects for all
  using (
    bucket_id = 'expense-receipts'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'expense-receipts'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_expense_receipts_storage"
  on storage.objects for all
  using (bucket_id = 'expense-receipts' and public.is_super_admin())
  with check (bucket_id = 'expense-receipts' and public.is_super_admin());
