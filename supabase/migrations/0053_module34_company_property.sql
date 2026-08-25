-- ============================================================================
-- Module 34: Company Assets ("Company Property" in code -- "company_assets"
-- is already taken by Module 21's Employee Assets catalog, a different
-- concept: that table is the pool of items assignable to individual
-- employees with a full assign/return workflow. This module is explicitly
-- "separate from employee assets" per its own spec text -- a general
-- registry of company-owned property that is NOT tied to any one person
-- (office furniture, shared vehicles, software licenses, access cards for
-- a building) but may optionally belong to a branch or department.
--
-- Admin/hr-only, no employee-facing visibility -- the spec gives no "useful
-- for employees" framing here (unlike Skills Management's explicit one),
-- so this follows the same "HR manages, RLS alone is enough" shape as
-- Branches/Departments/Company Documents: plain CRUD, no guard trigger,
-- no assignment workflow (that already exists, distinctly, in Module 21).
-- ============================================================================

create type public.company_property_category as enum (
  'office_equipment', 'furniture', 'vehicle', 'computer', 'software_license', 'access_card', 'other'
);
create type public.company_property_status as enum ('active', 'in_storage', 'under_maintenance', 'retired');

create table public.company_property (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  category public.company_property_category not null default 'other',
  description text,
  branch_id uuid references public.branches (id) on delete set null,
  department_id uuid references public.departments (id) on delete set null,
  vendor text,
  quantity int not null default 1 check (quantity > 0),
  purchase_date date,
  purchase_cost numeric(12, 2),
  warranty_expiry_date date,
  status public.company_property_status not null default 'active',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index company_property_company_id_idx on public.company_property (company_id);
create index company_property_branch_id_idx on public.company_property (branch_id);
create index company_property_department_id_idx on public.company_property (department_id);

create trigger set_updated_at before update on public.company_property
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS -- admin/hr only, matching Branches/Departments (no employee-facing
-- select policy at all, unlike Company Assets' employee_has_asset_
-- assignment carve-out, since there's no per-employee assignment concept
-- here to grant visibility into).
-- ----------------------------------------------------------------------------
alter table public.company_property enable row level security;

create policy "super_admin_full_access_company_property"
  on public.company_property for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_company_property"
  on public.company_property for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());
