-- ============================================================================
-- Module 30: Company Calendar
-- The calendar page itself is a read model over four sources -- holidays,
-- approved leave ("who's out"), and birthdays/work anniversaries derived
-- from profiles.date_of_birth/joining_date all already exist; this migration
-- adds the one genuinely new piece, custom one-off events HR wants to put on
-- the calendar (an all-hands, a team outing). company_events mirrors
-- Announcements (0018) exactly: branch_id/department_id nullable = company-
-- wide (same scoping model as Holidays), admin/hr write, everyone read, no
-- guard trigger needed since there's no self-service mutation path.
-- ============================================================================

create table public.company_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  title text not null,
  description text,
  event_date date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index company_events_company_id_idx on public.company_events (company_id);
create index company_events_event_date_idx on public.company_events (event_date);

create trigger set_updated_at before update on public.company_events
  for each row execute function public.set_updated_at();

alter table public.company_events enable row level security;

create policy "super_admin_full_access_company_events"
  on public.company_events for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "members_can_view_own_company_events"
  on public.company_events for select
  using (company_id = public.current_company_id());

create policy "admin_hr_can_insert_company_events"
  on public.company_events for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_update_company_events"
  on public.company_events for update
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_can_delete_company_events"
  on public.company_events for delete
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());
