-- ============================================================================
-- Fix: candidates.job_position_id was declared "on delete cascade" in
-- 0033, which silently deletes candidate records (interview history,
-- resumes) the moment their position is deleted -- confirmed live: deleting
-- a position with an active candidate wiped the candidate row entirely
-- instead of being blocked. Candidate records are exactly the kind of
-- historical data that should never be silently destroyed as a side
-- effect of deleting an unrelated row -- same reasoning as
-- salary_structure_items.component_id using "on delete restrict"
-- (0013_module11_payroll_management.sql) rather than cascade. This also
-- makes deleteJobPosition()'s existing 23503-error handling ("This
-- position has candidates on record — deactivate it instead") actually
-- reachable, since a restrict FK is what produces that error code.
-- ============================================================================

alter table public.candidates
  drop constraint candidates_job_position_id_fkey;

alter table public.candidates
  add constraint candidates_job_position_id_fkey
  foreign key (job_position_id) references public.job_positions (id) on delete restrict;
