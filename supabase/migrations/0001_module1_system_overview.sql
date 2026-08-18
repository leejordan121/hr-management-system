-- ============================================================================
-- Module 1: System Overview
-- Super Admin -> Companies -> Company Admin/HR -> Managers -> Employees
-- Multi-company, multi-branch, multi-department, multi-role, isolated data.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Role enum: represents the hierarchy levels from the spec.
-- ----------------------------------------------------------------------------
create type public.user_role as enum (
  'super_admin',
  'company_admin',
  'hr',
  'manager',
  'employee'
);

-- ----------------------------------------------------------------------------
-- companies
-- Full company profile fields (address, tax, currency, etc.) land in Module 3.
-- Module 1 only needs enough to anchor multi-tenancy.
-- ----------------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  is_active boolean not null default true,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.companies is 'Top-level tenant. Every branch, department, and profile belongs to exactly one company.';

-- ----------------------------------------------------------------------------
-- branches
-- ----------------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, code)
);

create index branches_company_id_idx on public.branches (company_id);

-- ----------------------------------------------------------------------------
-- departments
-- Hierarchical (self-referencing parent_department_id) and scoped to a branch.
-- department_head_id is added after profiles exists (see bottom of file).
-- ----------------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  parent_department_id uuid references public.departments (id) on delete set null,
  name text not null,
  code text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, code)
);

create index departments_company_id_idx on public.departments (company_id);
create index departments_branch_id_idx on public.departments (branch_id);
create index departments_parent_department_id_idx on public.departments (parent_department_id);

-- ----------------------------------------------------------------------------
-- profiles
-- One row per auth.users row. Carries the role + where the user sits in the
-- company/branch/department/manager hierarchy. super_admin rows have a null
-- company_id since they operate at the platform level, above any one company.
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid references public.companies (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  department_id uuid references public.departments (id) on delete set null,
  manager_id uuid references public.profiles (id) on delete set null,
  role public.user_role not null default 'employee',
  full_name text,
  email text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_super_admin_has_no_company
    check (role <> 'super_admin' or company_id is null)
);

create index profiles_company_id_idx on public.profiles (company_id);
create index profiles_branch_id_idx on public.profiles (branch_id);
create index profiles_department_id_idx on public.profiles (department_id);
create index profiles_manager_id_idx on public.profiles (manager_id);

-- Now that profiles exists, wire up the department head reference.
alter table public.departments
  add column department_head_id uuid references public.profiles (id) on delete set null;

-- ----------------------------------------------------------------------------
-- updated_at maintenance
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.companies
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.branches
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.departments
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- New auth user -> profile row.
-- Defaults to role 'employee' with no company; an admin assigns them to a
-- company/branch/department during onboarding (Module 19).
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- RLS helper functions
-- SECURITY DEFINER so they bypass RLS on `profiles` when called from within
-- another table's policy — otherwise a policy on `profiles` that queries
-- `profiles` again would recurse.
-- ----------------------------------------------------------------------------
create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'super_admin'
  );
$$;

create or replace function public.is_company_admin_or_hr()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('company_admin', 'hr')
  );
$$;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.companies enable row level security;
alter table public.branches enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;

-- companies -------------------------------------------------------------
create policy "super_admin_full_access_companies"
  on public.companies for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company"
  on public.companies for select
  using (id = public.current_company_id());

create policy "company_admin_can_update_own_company"
  on public.companies for update
  using (id = public.current_company_id() and public.current_role() = 'company_admin')
  with check (id = public.current_company_id() and public.current_role() = 'company_admin');

-- branches ----------------------------------------------------------------
create policy "super_admin_full_access_branches"
  on public.branches for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_branches"
  on public.branches for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_branches"
  on public.branches for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_branches"
  on public.branches for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_branches"
  on public.branches for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- departments ---------------------------------------------------------------
create policy "super_admin_full_access_departments"
  on public.departments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_departments"
  on public.departments for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_departments"
  on public.departments for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_departments"
  on public.departments for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_departments"
  on public.departments for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- profiles --------------------------------------------------------------
create policy "super_admin_full_access_profiles"
  on public.profiles for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_profiles"
  on public.profiles for select
  using (company_id = public.current_company_id());

create policy "users_can_update_own_profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "admin_hr_can_insert_profiles"
  on public.profiles for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_company_profiles"
  on public.profiles for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());
