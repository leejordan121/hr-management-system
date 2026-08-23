-- ============================================================================
-- Fix: "employees_view_assigned_assets" on company_assets queried
-- asset_assignments directly in its USING clause, and
-- "admin_hr_full_access_asset_assignments" on asset_assignments queries
-- company_assets back -- a genuine circular RLS reference. Confirmed
-- live: any select against company_assets errored with "infinite
-- recursion detected in policy for relation company_assets" (Postgres
-- error 42P17), which silently rendered as an empty table in the UI
-- rather than a visible error (the page swallows query errors like every
-- other page here, per established convention).
--
-- Fixed the same way current_company_id()/is_company_admin_or_hr()
-- already avoid recursion on `profiles`: a security definer helper
-- function that queries asset_assignments directly, bypassing RLS, so
-- evaluating company_assets' policy no longer re-triggers
-- asset_assignments' own RLS chain.
-- ============================================================================

create or replace function public.employee_has_asset_assignment(p_asset_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.asset_assignments
    where asset_id = p_asset_id and employee_id = p_employee_id
  );
$$;

drop policy if exists "employees_view_assigned_assets" on public.company_assets;

create policy "employees_view_assigned_assets"
  on public.company_assets for select
  using (public.employee_has_asset_assignment(company_assets.id, auth.uid()));
