-- ============================================================================
-- Module 21: Employee Assets
-- A physical inventory registry (company_assets) plus an effective-dated
-- assign/return ledger (asset_assignments) -- same master-record-plus-
-- history split as salary_structures/promotions, rather than cramming
-- "currently assigned to" onto the asset row directly. asset_status is
-- the quick filter; a partial unique index guarantees at most one
-- *active* (unreturned) assignment per asset, so "who has this right
-- now" is always a single unambiguous query away.
--
-- asset_assignments.asset_id uses "on delete restrict", not cascade --
-- Module 18 shipped with candidates.job_position_id on delete cascade
-- and live-verification caught it silently destroying candidate history
-- when a position was deleted. Assignment history must never be a
-- silent side effect of deleting the asset it points to.
--
-- Admin/hr manage everything; no guard trigger needed -- like
-- Promotions/Salary Components, there's no assigner/assignee split and
-- no multi-step state machine beyond what RLS (who) and the partial
-- unique index (at most one active assignment) already guarantee.
-- Employees get read-only visibility of their own current + past
-- assignments, same shape as employees_view_own_finalized_payslips.
-- ============================================================================

create type public.asset_status as enum ('available', 'assigned', 'under_maintenance', 'retired');

create table public.company_assets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  asset_tag text not null,
  name text not null,
  category text,
  serial_number text,
  purchase_date date,
  purchase_cost numeric(12, 2),
  status public.asset_status not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, asset_tag)
);

create index company_assets_company_id_idx on public.company_assets (company_id);

create table public.asset_assignments (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.company_assets (id) on delete restrict,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  assigned_date date not null default current_date,
  assigned_by uuid references public.profiles (id) on delete set null,
  returned_date date,
  returned_condition text,
  notes text,
  created_at timestamptz not null default now(),
  constraint asset_assignments_returned_after_assigned
    check (returned_date is null or returned_date >= assigned_date)
);

create index asset_assignments_asset_id_idx on public.asset_assignments (asset_id);
create index asset_assignments_employee_id_idx on public.asset_assignments (employee_id);

create unique index asset_assignments_one_active_per_asset
  on public.asset_assignments (asset_id) where returned_date is null;

create trigger set_updated_at before update on public.company_assets
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.company_assets enable row level security;
alter table public.asset_assignments enable row level security;

-- company_assets -------------------------------------------------------------
create policy "super_admin_full_access_company_assets"
  on public.company_assets for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_company_assets"
  on public.company_assets for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_assigned_assets"
  on public.company_assets for select
  using (
    exists (
      select 1 from public.asset_assignments aa
      where aa.asset_id = company_assets.id and aa.employee_id = auth.uid()
    )
  );

-- asset_assignments (scoped via its parent asset's company) ------------------
create policy "super_admin_full_access_asset_assignments"
  on public.asset_assignments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_asset_assignments"
  on public.asset_assignments for all
  using (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.company_assets ca
      where ca.id = asset_assignments.asset_id
        and ca.company_id = public.current_company_id()
    )
  )
  with check (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.company_assets ca
      where ca.id = asset_assignments.asset_id
        and ca.company_id = public.current_company_id()
    )
  );

create policy "employees_view_own_assignments"
  on public.asset_assignments for select
  using (employee_id = auth.uid());
