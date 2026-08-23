-- ============================================================================
-- Module 14: Employee Loans / Advances
-- HR issues a loan/advance with an equal-installment repayment schedule.
-- Repayment happens two ways: automatically, as a payroll deduction (see
-- computePayslipsForRun/finalizePayRun in run-payroll.ts and
-- payroll/runs/[id]/actions.ts) once a pay run covering an installment's
-- due date is finalized; or manually (markInstallmentPaidManually), for
-- cash repayment outside payroll. Installments are only written to while
-- a pay run is *finalizing* -- draft payslip computation reads pending
-- installments to preview the deduction but never mutates them, so a
-- draft recompute/discard needs no revert logic here.
--
-- Admin/hr only, no employee self-service -- same shape as Promotions/
-- Onboarding. Loans/installments are never hard-deleted: cancelling a
-- loan waives its remaining pending installments instead, preserving the
-- repayment history (same "never destroy ledger history" posture as
-- candidates using on delete restrict rather than cascade).
-- ============================================================================

create type public.loan_type as enum ('loan', 'advance');
create type public.loan_status as enum ('active', 'completed', 'cancelled');
create type public.loan_installment_status as enum ('pending', 'deducted', 'paid_manually', 'waived');

create table public.employee_loans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  loan_type public.loan_type not null default 'loan',
  principal_amount numeric(12, 2) not null check (principal_amount > 0),
  installment_count integer not null check (installment_count > 0),
  installment_amount numeric(12, 2) not null check (installment_amount > 0),
  start_date date not null default current_date,
  reason text,
  status public.loan_status not null default 'active',
  approved_by uuid references public.profiles (id) on delete set null,
  cancelled_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employee_loans_company_id_idx on public.employee_loans (company_id);
create index employee_loans_employee_id_idx on public.employee_loans (employee_id);

create table public.loan_installments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.employee_loans (id) on delete cascade,
  installment_number integer not null,
  due_date date not null,
  amount numeric(12, 2) not null check (amount > 0),
  status public.loan_installment_status not null default 'pending',
  payslip_id uuid references public.payslips (id) on delete set null,
  paid_at timestamptz,
  unique (loan_id, installment_number)
);

create index loan_installments_loan_id_idx on public.loan_installments (loan_id);
create index loan_installments_status_due_date_idx on public.loan_installments (status, due_date);

-- Nullable + no backing salary_components row, same reasoning as
-- payslip_items.component_id/component_name for the auto-generated
-- "Loss of Pay" line -- the item must survive an installment (or its
-- parent loan) being deleted, though in practice neither ever is.
alter table public.payslip_items
  add column loan_installment_id uuid references public.loan_installments (id) on delete set null;

create trigger set_updated_at before update on public.employee_loans
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Only company_admin/hr/super_admin can reach employee_loans at all (see RLS
-- below), so this trigger is defense-in-depth on *which transition/edit*,
-- not *who* -- same split as guard_pay_run_updates.
-- ----------------------------------------------------------------------------
create or replace function public.guard_employee_loan_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  if old.status in ('completed', 'cancelled') then
    raise exception 'This loan is closed and cannot be modified.';
  end if;

  if exists (
    select 1 from public.loan_installments li
    where li.loan_id = old.id and li.status <> 'pending'
  ) then
    if new.principal_amount is distinct from old.principal_amount
      or new.installment_count is distinct from old.installment_count
      or new.installment_amount is distinct from old.installment_amount
      or new.start_date is distinct from old.start_date
      or new.employee_id is distinct from old.employee_id
    then
      raise exception 'Repayment terms cannot be changed after installments have been paid.';
    end if;
  end if;

  return new;
end;
$$;

create trigger guard_employee_loan_updates
  before update on public.employee_loans
  for each row execute function public.guard_employee_loan_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.employee_loans enable row level security;
alter table public.loan_installments enable row level security;

-- employee_loans -----------------------------------------------------------
create policy "super_admin_full_access_employee_loans"
  on public.employee_loans for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_employee_loans"
  on public.employee_loans for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- loan_installments (scoped via its parent loan's company) -----------------
create policy "super_admin_full_access_loan_installments"
  on public.loan_installments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_loan_installments"
  on public.loan_installments for all
  using (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.employee_loans el
      where el.id = loan_installments.loan_id
        and el.company_id = public.current_company_id()
    )
  )
  with check (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.employee_loans el
      where el.id = loan_installments.loan_id
        and el.company_id = public.current_company_id()
    )
  );
