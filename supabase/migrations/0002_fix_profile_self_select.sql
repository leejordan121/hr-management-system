-- ============================================================================
-- Fix: users could not see their own `profiles` row while company_id is
-- NULL (e.g. brand-new sign-ups, or the bootstrap super_admin before being
-- assigned). The existing "members_can_view_own_company_profiles" policy
-- compares company_id = current_company_id(), and NULL = NULL is never
-- true in SQL, so it silently excluded the row. Add an explicit
-- "see your own row by id" policy as a fallback.
-- ============================================================================

create policy "users_can_view_own_profile"
  on public.profiles for select
  using (id = auth.uid());
