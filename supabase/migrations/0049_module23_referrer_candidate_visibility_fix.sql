-- ============================================================================
-- Module 23 fix: /referrals shows a "Pipeline" column that joins through to
-- the converted candidate's status (candidates(status)), so a referrer can
-- see how their referral is progressing. But candidates (0033) is strictly
-- admin/hr-only -- no employee-facing select policy exists at all -- so
-- PostgREST's embed silently returns null for every referrer, confirmed
-- live: the Pipeline column always showed "—" even for a converted
-- referral with a real candidate row behind it.
--
-- Narrow, additive fix: a referrer may see ONLY the specific candidate row
-- that their own referral produced (via employee_referrals.candidate_id).
-- One-directional (candidates -> employee_referrals) -- employee_referrals'
-- own select policies don't query candidates back, so this can't recurse
-- the way the Module 21 assets bug did.
-- ============================================================================

create policy "referrers_view_own_referred_candidates"
  on public.candidates for select
  using (
    exists (
      select 1 from public.employee_referrals
      where employee_referrals.candidate_id = candidates.id
        and employee_referrals.referrer_id = auth.uid()
    )
  );
