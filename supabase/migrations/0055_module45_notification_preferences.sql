-- ============================================================================
-- Module 45: Settings -- Notification Preferences
-- The spec's "Notification Settings" (email/push/reminder toggles) doesn't
-- map onto this system as-is: there is no email or push delivery mechanism
-- anywhere in the codebase (Module 29 built in-app notifications only), so a
-- toggle for either would be a dead control. What genuinely IS missing and
-- buildable: letting each employee mute categories of the in-app
-- notification types that already exist (public.notification_type, from
-- 0042_module29_notifications.sql).
-- ============================================================================

create table public.notification_preferences (
  employee_id uuid primary key references public.profiles (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  muted_types public.notification_type[] not null default '{}',
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS: purely a personal preference -- only the employee themselves (and
-- super_admin, for consistency with every other table) ever needs access.
-- No admin/hr policy: there's no legitimate support/oversight reason for HR
-- to see which notification categories a colleague has muted.
-- ----------------------------------------------------------------------------
alter table public.notification_preferences enable row level security;

create policy "super_admin_full_access_notification_preferences"
  on public.notification_preferences for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "employees_manage_own_notification_preferences"
  on public.notification_preferences for all
  using (employee_id = auth.uid())
  with check (employee_id = auth.uid() and company_id = public.current_company_id());
