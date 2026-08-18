-- ============================================================================
-- Module 10: Holiday Management
-- HR defines public/company/custom holidays, company-wide or scoped to a
-- branch/department, with an is_recurring flag for annual holidays (so
-- Christmas doesn't need re-entering every year -- the stored date's
-- month/day is reused, the year is resolved wherever it's needed).
-- No self-service mutation path exists (HR/admin manage, everyone reads),
-- so unlike shifts/leave this needs no column-level guard trigger.
-- ============================================================================

create type public.holiday_type as enum ('public', 'company', 'custom');

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  name text not null,
  date date not null,
  holiday_type public.holiday_type not null default 'company',
  is_recurring boolean not null default false,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index holidays_company_id_idx on public.holidays (company_id);
create index holidays_date_idx on public.holidays (date);

create trigger set_updated_at before update on public.holidays
  for each row execute function public.set_updated_at();

alter table public.holidays enable row level security;

create policy "super_admin_full_access_holidays"
  on public.holidays for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_holidays"
  on public.holidays for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_holidays"
  on public.holidays for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_holidays"
  on public.holidays for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_holidays"
  on public.holidays for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());
