-- ============================================================================
-- Fix: the guard_profile_updates trigger from migration 0006 blocks ALL
-- updates to `profiles`, including ones made by the service_role client —
-- triggers always fire regardless of RLS bypass status (BYPASSRLS only
-- exempts row-security POLICIES, not triggers). This silently broke
-- legitimate backend operations that use the service-role client, e.g. the
-- "Add employee" invite flow (Module 4), which sets company_id/role for a
-- newly invited user via the admin client.
--
-- Fix: exempt service_role requests entirely at the top of the trigger.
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
  if auth.role() = 'service_role' then
    return new;
  end if;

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
