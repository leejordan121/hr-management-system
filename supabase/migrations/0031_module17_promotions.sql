-- ============================================================================
-- Module 17: Promotion & Salary Changes
-- A denormalized historical ledger (previous/new position, previous/new
-- salary, effective date, reason, approved by) -- same reasoning as
-- approval_decisions/audit_logs denormalizing for fast, simple history
-- reads. profiles.job_title and salary_structures remain the actual
-- source of truth for "what's true right now"; a promotion event updates
-- both of those (app-layer, see createPromotion) and this table just
-- records the narrative of that change. Both of those writes are already
-- covered by Module 40's audit log triggers, so no new audit work here.
--
-- Admin/hr only, no assigner/assignee split and no draft/immutability
-- requirement -- same "HR manages, RLS alone is enough" shape as
-- Holidays/Announcements/Salary Components.
-- ============================================================================

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  previous_position text,
  new_position text not null,
  previous_salary numeric(12, 2),
  new_salary numeric(12, 2) not null,
  effective_date date not null,
  reason text,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index promotions_company_id_idx on public.promotions (company_id);
create index promotions_employee_id_idx on public.promotions (employee_id);

create trigger set_updated_at before update on public.promotions
  for each row execute function public.set_updated_at();

alter table public.promotions enable row level security;

create policy "super_admin_full_access_promotions"
  on public.promotions for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_promotions"
  on public.promotions for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());
