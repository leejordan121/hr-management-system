-- ============================================================================
-- Fix: users_can_update_own_profile (Module 1) lets a signed-in user update
-- ANY column on their own profiles row, not just personal fields — RLS row
-- policies can't restrict which columns change, only which rows are
-- touched. Without this, a plain `employee` could call the Supabase API
-- directly (bypassing the app's UI entirely) and set their own role to
-- company_admin, reassign their own company_id, reactivate a terminated
-- status, etc. The app UI never exposed this, but the database itself
-- didn't stop it — RLS is the real boundary, not the UI.
--
-- Fix via a BEFORE UPDATE trigger (the standard Postgres pattern for
-- column-level restriction, since CHECK/USING can't compare OLD vs NEW):
--   - Only an actual super_admin can ever hold/grant the super_admin role.
--   - super_admin, and company_admin/hr editing someone ELSE, are otherwise
--     unrestricted (existing RLS policies already scope who they can touch).
--   - Anyone editing their OWN row (including company_admin/hr editing
--     themselves) can only change personal fields — not role, company,
--     department, branch, manager, employment type/status, dates, etc.
-- ============================================================================

create or replace function public.guard_profile_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  select role into actor_role from public.profiles where id = auth.uid();

  if new.role = 'super_admin' and actor_role is distinct from 'super_admin' then
    raise exception 'Only a super admin can assign the super_admin role.';
  end if;

  if actor_role = 'super_admin' then
    return new;
  end if;

  if actor_role in ('company_admin', 'hr') and new.id <> auth.uid() then
    return new;
  end if;

  if new.id = auth.uid() then
    if new.role is distinct from old.role
      or new.company_id is distinct from old.company_id
      or new.branch_id is distinct from old.branch_id
      or new.department_id is distinct from old.department_id
      or new.manager_id is distinct from old.manager_id
      or new.employment_type is distinct from old.employment_type
      or new.employee_status is distinct from old.employee_status
      or new.employee_number is distinct from old.employee_number
      or new.job_title is distinct from old.job_title
      or new.joining_date is distinct from old.joining_date
      or new.confirmation_date is distinct from old.confirmation_date
      or new.probation_end_date is distinct from old.probation_end_date
      or new.contract_start_date is distinct from old.contract_start_date
      or new.contract_end_date is distinct from old.contract_end_date
      or new.work_location is distinct from old.work_location
      or new.is_active is distinct from old.is_active
    then
      raise exception 'You can only update your own personal information, not employment details.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this profile.';
end;
$$;

create trigger guard_profile_updates
  before update on public.profiles
  for each row execute function public.guard_profile_updates();
