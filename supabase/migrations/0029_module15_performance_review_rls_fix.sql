-- ============================================================================
-- Fix: 0028's SQL Editor paste truncated partway through (same class of
-- issue as 0026's fix for 0025 -- a large multi-statement paste silently
-- cut off without erroring). Everything from reviewer_select_own_reviews
-- onward -- including ALL of performance_review_ratings' RLS policies --
-- never actually got created. Confirmed live: performance_review_ratings
-- has RLS enabled with zero policies, so even admin/hr's insert was denied
-- outright, and a manager could not see or create their own reviews.
--
-- Every statement below is drop-if-exists-then-create, so it's safe to
-- re-run regardless of exactly where the previous paste was cut off.
-- ============================================================================

drop policy if exists "reviewer_select_own_reviews" on public.performance_reviews;
create policy "reviewer_select_own_reviews"
  on public.performance_reviews for select
  using (reviewer_id = auth.uid());

drop policy if exists "reviewer_insert_own_reviews" on public.performance_reviews;
create policy "reviewer_insert_own_reviews"
  on public.performance_reviews for insert
  with check (
    company_id = public.current_company_id()
    and reviewer_id = auth.uid()
  );

drop policy if exists "reviewer_update_own_draft_reviews" on public.performance_reviews;
create policy "reviewer_update_own_draft_reviews"
  on public.performance_reviews for update
  using (reviewer_id = auth.uid() and status = 'draft')
  with check (reviewer_id = auth.uid());

drop policy if exists "reviewer_delete_own_draft_reviews" on public.performance_reviews;
create policy "reviewer_delete_own_draft_reviews"
  on public.performance_reviews for delete
  using (reviewer_id = auth.uid() and status = 'draft');

drop policy if exists "employee_view_own_submitted_reviews" on public.performance_reviews;
create policy "employee_view_own_submitted_reviews"
  on public.performance_reviews for select
  using (employee_id = auth.uid() and status = 'submitted');

drop policy if exists "managers_view_reports_submitted_reviews" on public.performance_reviews;
create policy "managers_view_reports_submitted_reviews"
  on public.performance_reviews for select
  using (
    status = 'submitted'
    and exists (
      select 1 from public.profiles
      where id = performance_reviews.employee_id and manager_id = auth.uid()
    )
  );

drop policy if exists "super_admin_full_access_performance_review_ratings" on public.performance_review_ratings;
create policy "super_admin_full_access_performance_review_ratings"
  on public.performance_review_ratings for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "admin_hr_select_performance_review_ratings" on public.performance_review_ratings;
create policy "admin_hr_select_performance_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

drop policy if exists "admin_hr_insert_performance_review_ratings" on public.performance_review_ratings;
create policy "admin_hr_insert_performance_review_ratings"
  on public.performance_review_ratings for insert
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

drop policy if exists "admin_hr_update_draft_performance_review_ratings" on public.performance_review_ratings;
create policy "admin_hr_update_draft_performance_review_ratings"
  on public.performance_review_ratings for update
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
        and pr.status = 'draft'
    )
  )
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

drop policy if exists "admin_hr_delete_draft_performance_review_ratings" on public.performance_review_ratings;
create policy "admin_hr_delete_draft_performance_review_ratings"
  on public.performance_review_ratings for delete
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
        and pr.status = 'draft'
    )
  );

drop policy if exists "reviewer_select_own_review_ratings" on public.performance_review_ratings;
create policy "reviewer_select_own_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id and pr.reviewer_id = auth.uid()
    )
  );

drop policy if exists "reviewer_insert_own_draft_review_ratings" on public.performance_review_ratings;
create policy "reviewer_insert_own_draft_review_ratings"
  on public.performance_review_ratings for insert
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  );

drop policy if exists "reviewer_update_own_draft_review_ratings" on public.performance_review_ratings;
create policy "reviewer_update_own_draft_review_ratings"
  on public.performance_review_ratings for update
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  )
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  );

drop policy if exists "reviewer_delete_own_draft_review_ratings" on public.performance_review_ratings;
create policy "reviewer_delete_own_draft_review_ratings"
  on public.performance_review_ratings for delete
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  );

drop policy if exists "employee_view_own_submitted_review_ratings" on public.performance_review_ratings;
create policy "employee_view_own_submitted_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.employee_id = auth.uid()
        and pr.status = 'submitted'
    )
  );

drop policy if exists "managers_view_reports_submitted_review_ratings" on public.performance_review_ratings;
create policy "managers_view_reports_submitted_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      join public.profiles p on p.id = pr.employee_id
      where pr.id = performance_review_ratings.review_id
        and pr.status = 'submitted'
        and p.manager_id = auth.uid()
    )
  );
