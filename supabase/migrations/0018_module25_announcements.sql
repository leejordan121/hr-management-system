-- ============================================================================
-- Module 25: Company Announcements
-- HR/admin posts announcements, company-wide or scoped to a branch/
-- department (same nullable-scope model as Holidays, 0011). An optional
-- expiry date lets an announcement drop out of the feed on its own. No
-- read/unread tracking -- this is a plain feed, not a per-employee state
-- table, matching the scope decided for this pass.
-- Like Holidays, there's no self-service mutation path (HR/admin manage,
-- everyone reads), so this needs no column-level guard trigger.
-- ============================================================================

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  title text not null,
  body text not null,
  is_pinned boolean not null default false,
  expires_at date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index announcements_company_id_idx on public.announcements (company_id);

create trigger set_updated_at before update on public.announcements
  for each row execute function public.set_updated_at();

alter table public.announcements enable row level security;

create policy "super_admin_full_access_announcements"
  on public.announcements for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_announcements"
  on public.announcements for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_announcements"
  on public.announcements for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_announcements"
  on public.announcements for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_announcements"
  on public.announcements for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());
