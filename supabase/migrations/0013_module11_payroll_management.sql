-- ============================================================================
-- Module 11: Payroll Management
-- Company-configurable salary components (earnings/deductions), an
-- effective-dated salary structure per employee, and a pay-run workflow
-- (draft -> finalized -> paid) that snapshots computed payslips.
--
-- Scope decisions:
-- - Fixed salary per pay period, not hourly -- Attendance/Shifts don't
--   compute worked hours yet (0008/0009 only track check-in/out timestamps
--   and shift metadata), so hourly payroll would require building that
--   first. Out of scope here.
-- - Admin/HR only: unlike Leave/Expenses there is no employee self-service
--   mutation path and no manager-of-record review step, so (like Holidays,
--   0011) salary_components/salary_structures/pay_runs need no column-level
--   guard trigger -- RLS alone is enough to say *who* may write. pay_runs
--   still gets one guard trigger, purely to enforce the *transition* rules
--   (no un-finalizing, no editing a locked period) since RLS can't express
--   that.
-- - payslips/payslip_items are frozen snapshots, not live-computed from
--   salary_structures -- editing an employee's pay later must never change
--   an already-generated payslip's numbers. They have no status of their
--   own; mutability follows the parent pay_run's status (only while draft).
-- - Employees get read-only RLS access to their own finalized/paid
--   payslips, even though no UI in this module surfaces it -- that's
--   Module 12 (Payslips)'s job, and this way it needs no further migration.
-- ============================================================================

create type public.salary_component_type as enum ('earning', 'deduction');
create type public.salary_calculation_type as enum ('fixed', 'percent_of_basic');
create type public.pay_run_status as enum ('draft', 'finalized', 'paid');

create table public.salary_components (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  component_type public.salary_component_type not null,
  calculation_type public.salary_calculation_type not null default 'fixed',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name)
);

create index salary_components_company_id_idx on public.salary_components (company_id);

create table public.salary_structures (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  basic_salary numeric(12, 2) not null check (basic_salary > 0),
  effective_from date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, effective_from)
);

create index salary_structures_company_id_idx on public.salary_structures (company_id);
create index salary_structures_employee_id_idx on public.salary_structures (employee_id, effective_from);

create table public.salary_structure_items (
  id uuid primary key default gen_random_uuid(),
  salary_structure_id uuid not null references public.salary_structures (id) on delete cascade,
  component_id uuid not null references public.salary_components (id) on delete restrict,
  -- Fixed-amount components store a currency value here; percent_of_basic
  -- components store the percentage (e.g. 10.00 = 10% of basic_salary).
  value numeric(12, 2) not null check (value >= 0),
  unique (salary_structure_id, component_id)
);

create index salary_structure_items_structure_id_idx on public.salary_structure_items (salary_structure_id);

create table public.pay_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  period_start date not null,
  period_end date not null,
  status public.pay_run_status not null default 'draft',
  finalized_at timestamptz,
  finalized_by uuid references public.profiles (id) on delete set null,
  paid_at timestamptz,
  paid_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, period_start, period_end),
  check (period_end >= period_start)
);

create index pay_runs_company_id_idx on public.pay_runs (company_id);

create table public.payslips (
  id uuid primary key default gen_random_uuid(),
  pay_run_id uuid not null references public.pay_runs (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  basic_salary numeric(12, 2) not null,
  gross_earnings numeric(12, 2) not null,
  total_deductions numeric(12, 2) not null,
  net_pay numeric(12, 2) not null,
  working_days numeric(5, 1) not null,
  paid_days numeric(5, 1) not null,
  unpaid_leave_days numeric(5, 1) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pay_run_id, employee_id)
);

create index payslips_company_id_idx on public.payslips (company_id);
create index payslips_employee_id_idx on public.payslips (employee_id);
create index payslips_pay_run_id_idx on public.payslips (pay_run_id);

create table public.payslip_items (
  id uuid primary key default gen_random_uuid(),
  payslip_id uuid not null references public.payslips (id) on delete cascade,
  -- Nullable + a name snapshot: the line item must survive a component
  -- being renamed or deleted later, and the auto-generated "Loss of Pay"
  -- deduction has no backing salary_components row at all.
  component_id uuid references public.salary_components (id) on delete set null,
  component_name text not null,
  component_type public.salary_component_type not null,
  amount numeric(12, 2) not null,
  created_at timestamptz not null default now()
);

create index payslip_items_payslip_id_idx on public.payslip_items (payslip_id);

create trigger set_updated_at before update on public.salary_components
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.salary_structures
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.pay_runs
  for each row execute function public.set_updated_at();

create trigger set_updated_at before update on public.payslips
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- pay_runs state machine: draft -> finalized -> paid, one-way, and a
-- finalized/paid run's period can't be edited out from under its payslips.
-- Only company_admin/hr/super_admin can reach this table at all (see RLS
-- below), so this is defense-in-depth on *which transition*, not *who*.
-- ----------------------------------------------------------------------------
create or replace function public.guard_pay_run_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  if old.status = 'paid' then
    raise exception 'A paid pay run cannot be modified.';
  end if;

  if old.status = 'finalized' then
    if new.status = 'draft' then
      raise exception 'A finalized pay run cannot be reverted to draft.';
    end if;
    if new.period_start is distinct from old.period_start
      or new.period_end is distinct from old.period_end
      or new.company_id is distinct from old.company_id
    then
      raise exception 'A finalized pay run''s period cannot be changed.';
    end if;
    if new.status = 'paid' and (new.paid_at is null or new.paid_by is null) then
      raise exception 'Marking a pay run paid requires paid_at and paid_by.';
    end if;
    return new;
  end if;

  -- old.status = 'draft': free to edit, or move forward to 'finalized'.
  if new.status = 'paid' then
    raise exception 'A draft pay run must be finalized before it can be paid.';
  end if;
  if new.status = 'finalized' and (new.finalized_at is null or new.finalized_by is null) then
    raise exception 'Finalizing a pay run requires finalized_at and finalized_by.';
  end if;
  return new;
end;
$$;

create trigger guard_pay_run_updates
  before update on public.pay_runs
  for each row execute function public.guard_pay_run_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.salary_components enable row level security;
alter table public.salary_structures enable row level security;
alter table public.salary_structure_items enable row level security;
alter table public.pay_runs enable row level security;
alter table public.payslips enable row level security;
alter table public.payslip_items enable row level security;

-- salary_components -----------------------------------------------------------
create policy "super_admin_full_access_salary_components"
  on public.salary_components for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_salary_components"
  on public.salary_components for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- salary_structures -------------------------------------------------------------
create policy "super_admin_full_access_salary_structures"
  on public.salary_structures for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_salary_structures"
  on public.salary_structures for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- salary_structure_items (scoped via its parent structure's company) ------------
create policy "super_admin_full_access_salary_structure_items"
  on public.salary_structure_items for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_salary_structure_items"
  on public.salary_structure_items for all
  using (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.salary_structures ss
      where ss.id = salary_structure_items.salary_structure_id
        and ss.company_id = public.current_company_id()
    )
  )
  with check (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.salary_structures ss
      where ss.id = salary_structure_items.salary_structure_id
        and ss.company_id = public.current_company_id()
    )
  );

-- pay_runs ------------------------------------------------------------------
create policy "super_admin_full_access_pay_runs"
  on public.pay_runs for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_select_pay_runs"
  on public.pay_runs for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_insert_pay_runs"
  on public.pay_runs for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_update_pay_runs"
  on public.pay_runs for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_delete_draft_pay_runs"
  on public.pay_runs for delete
  using (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and status = 'draft'
  );

-- payslips --------------------------------------------------------------------
-- Mutability follows the parent pay_run's status (draft only); select is
-- unrestricted for admin/hr and scoped to the employee's own non-draft rows
-- otherwise -- see the migration header comment for why.
create policy "super_admin_full_access_payslips"
  on public.payslips for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_select_payslips"
  on public.payslips for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_finalized_payslips"
  on public.payslips for select
  using (
    employee_id = auth.uid()
    and exists (
      select 1 from public.pay_runs pr
      where pr.id = payslips.pay_run_id and pr.status <> 'draft'
    )
  );

create policy "admin_hr_insert_draft_payslips"
  on public.payslips for insert
  with check (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and exists (
      select 1 from public.pay_runs pr
      where pr.id = payslips.pay_run_id and pr.status = 'draft'
    )
  );

create policy "admin_hr_update_draft_payslips"
  on public.payslips for update
  using (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and exists (
      select 1 from public.pay_runs pr
      where pr.id = payslips.pay_run_id and pr.status = 'draft'
    )
  )
  with check (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and exists (
      select 1 from public.pay_runs pr
      where pr.id = payslips.pay_run_id and pr.status = 'draft'
    )
  );

create policy "admin_hr_delete_draft_payslips"
  on public.payslips for delete
  using (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and exists (
      select 1 from public.pay_runs pr
      where pr.id = payslips.pay_run_id and pr.status = 'draft'
    )
  );

-- payslip_items (scoped via its parent payslip) --------------------------------
create policy "super_admin_full_access_payslip_items"
  on public.payslip_items for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_select_payslip_items"
  on public.payslip_items for select
  using (
    exists (
      select 1 from public.payslips p
      where p.id = payslip_items.payslip_id
        and p.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "employees_view_own_finalized_payslip_items"
  on public.payslip_items for select
  using (
    exists (
      select 1 from public.payslips p
      join public.pay_runs pr on pr.id = p.pay_run_id
      where p.id = payslip_items.payslip_id
        and p.employee_id = auth.uid()
        and pr.status <> 'draft'
    )
  );

create policy "admin_hr_insert_draft_payslip_items"
  on public.payslip_items for insert
  with check (
    exists (
      select 1 from public.payslips p
      join public.pay_runs pr on pr.id = p.pay_run_id
      where p.id = payslip_items.payslip_id
        and p.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
        and pr.status = 'draft'
    )
  );

create policy "admin_hr_delete_draft_payslip_items"
  on public.payslip_items for delete
  using (
    exists (
      select 1 from public.payslips p
      join public.pay_runs pr on pr.id = p.pay_run_id
      where p.id = payslip_items.payslip_id
        and p.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
        and pr.status = 'draft'
    )
  );
