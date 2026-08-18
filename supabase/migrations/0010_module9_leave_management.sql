-- ============================================================================
-- Module 9: Leave Management
-- Company-configurable leave types, per-employee/year allocations, and a
-- request/approval flow. "Used" days are always computed from approved
-- leave_requests rather than stored on the balance row, so there's a single
-- source of truth instead of a counter that can drift out of sync.
--
-- Approval is single-stage (an employee's manager-of-record, or company
-- admin/HR) rather than a configurable multi-step chain — the spec's own
-- "Approval Workflow Engine" is a later, separate module (39); building a
-- generic workflow engine now would be speculative for a system with one
-- workflow so far.
-- ============================================================================

create type public.leave_request_status as enum (
  'pending',
  'approved',
  'rejected',
  'cancelled'
);

create table public.leave_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  is_paid boolean not null default true,
  requires_attachment boolean not null default false,
  default_allocation_days numeric(5, 1) not null default 0 check (default_allocation_days >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name)
);

create index leave_types_company_id_idx on public.leave_types (company_id);

create table public.leave_balances (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  leave_type_id uuid not null references public.leave_types (id) on delete cascade,
  year smallint not null,
  allocated_days numeric(5, 1) not null default 0 check (allocated_days >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, leave_type_id, year)
);

create index leave_balances_company_id_idx on public.leave_balances (company_id);
create index leave_balances_employee_id_idx on public.leave_balances (employee_id);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  leave_type_id uuid not null references public.leave_types (id) on delete restrict,
  start_date date not null,
  end_date date not null,
  days_count numeric(5, 1) not null check (days_count > 0),
  reason text,
  attachment_path text,
  status public.leave_request_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index leave_requests_company_id_idx on public.leave_requests (company_id);
create index leave_requests_employee_id_idx on public.leave_requests (employee_id);
create index leave_requests_status_idx on public.leave_requests (status);
create index leave_requests_date_range_idx on public.leave_requests (start_date, end_date);

create trigger set_updated_at before update on public.leave_types
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.leave_balances
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.leave_requests
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard on leave_requests updates — same class of problem as
-- guard_attendance_updates: RLS row policies can gate which rows a manager
-- or the requester can touch, but not which columns. Without this, a
-- "reviewer" update could silently rewrite the dates/employee of a request
-- while approving it, and a requester could edit their own request after
-- submission instead of just cancelling it.
-- ----------------------------------------------------------------------------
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
    if new.leave_type_id is distinct from old.leave_type_id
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

create trigger guard_leave_request_updates
  before update on public.leave_requests
  for each row execute function public.guard_leave_request_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.leave_types enable row level security;
alter table public.leave_balances enable row level security;
alter table public.leave_requests enable row level security;

-- leave_types -----------------------------------------------------------
create policy "super_admin_full_access_leave_types"
  on public.leave_types for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_leave_types"
  on public.leave_types for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_leave_types"
  on public.leave_types for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_leave_types"
  on public.leave_types for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_leave_types"
  on public.leave_types for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- leave_balances ----------------------------------------------------------
create policy "super_admin_full_access_leave_balances"
  on public.leave_balances for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "employees_view_own_leave_balance"
  on public.leave_balances for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_leave_balance"
  on public.leave_balances for select
  using (
    exists (
      select 1 from public.profiles
      where id = leave_balances.employee_id and manager_id = auth.uid()
    )
  );

create policy "admin_hr_full_access_leave_balances"
  on public.leave_balances for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- leave_requests ------------------------------------------------------------
create policy "super_admin_full_access_leave_requests"
  on public.leave_requests for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "employees_view_own_leave_requests"
  on public.leave_requests for select
  using (employee_id = auth.uid());

create policy "managers_view_reports_leave_requests"
  on public.leave_requests for select
  using (
    exists (
      select 1 from public.profiles
      where id = leave_requests.employee_id and manager_id = auth.uid()
    )
  );

create policy "admin_hr_full_access_leave_requests"
  on public.leave_requests for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_insert_own_leave_requests"
  on public.leave_requests for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status = 'pending'
  );

create policy "employees_update_own_pending_leave_requests"
  on public.leave_requests for update
  using (employee_id = auth.uid() and status = 'pending')
  with check (employee_id = auth.uid());

create policy "managers_update_reports_leave_requests"
  on public.leave_requests for update
  using (
    exists (
      select 1 from public.profiles
      where id = leave_requests.employee_id and manager_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = leave_requests.employee_id and manager_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<employee_id>/<file>.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('leave-attachments', 'leave-attachments', false)
on conflict (id) do nothing;

create policy "employees_can_upload_own_leave_attachments"
  on storage.objects for insert
  with check (
    bucket_id = 'leave-attachments'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "employees_can_read_own_leave_attachments"
  on storage.objects for select
  using (
    bucket_id = 'leave-attachments'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "employees_can_delete_own_leave_attachments"
  on storage.objects for delete
  using (
    bucket_id = 'leave-attachments'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "managers_can_read_reports_leave_attachments"
  on storage.objects for select
  using (
    bucket_id = 'leave-attachments'
    and exists (
      select 1 from public.leave_requests lr
      join public.profiles p on p.id = lr.employee_id
      where lr.attachment_path = storage.objects.name
        and p.manager_id = auth.uid()
    )
  );

create policy "admin_hr_can_manage_leave_attachments_storage"
  on storage.objects for all
  using (
    bucket_id = 'leave-attachments'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'leave-attachments'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_leave_attachments_storage"
  on storage.objects for all
  using (bucket_id = 'leave-attachments' and public.is_super_admin())
  with check (bucket_id = 'leave-attachments' and public.is_super_admin());
