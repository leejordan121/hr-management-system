-- QA found that HR could never actually save the payroll cutoff-day
-- setting: updatePayrollCutoffDay() (src/app/(app)/company/payroll-settings/
-- actions.ts) is gated by requireCompanyAdminOrHr(), correctly matching
-- the feature's own stated intent ("HR/admin can choose how their pay
-- periods are defined"), but the RLS UPDATE policy on public.companies
-- only ever allowed company_admin -- so an HR user's write was silently
-- dropped by RLS (0 rows matched), and since the action's update() call
-- has no .select() chained, PostgREST returns no error either. The
-- action reported "success" while nothing was actually written.
--
-- Widening this specific policy to admin_hr is safe: every OTHER
-- company-profile field remains blocked for HR at the app layer by
-- company/profile/actions.ts's own canEditCompany() check (company_admin-
-- only there, independent of this RLS policy) -- this migration only
-- fixes what the database itself allows an update to touch at all, not
-- which fields the app chooses to expose to which role.
drop policy if exists "company_admin_can_update_own_company" on public.companies;

create policy "company_admin_can_update_own_company"
  on public.companies for update
  using (id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (id = public.current_company_id() and public.is_company_admin_or_hr());
