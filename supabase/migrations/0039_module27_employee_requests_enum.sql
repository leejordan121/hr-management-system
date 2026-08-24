-- ============================================================================
-- Module 27 follow-up: adds the new subject_type value for the Employee
-- Requests approval flow built in 0040. Postgres won't let a newly-added
-- enum value be used in the same transaction that adds it, so this is a
-- separate, tiny migration that must be applied (and committed) before
-- 0040 -- same reasoning, same shape as 0024 (which did this for
-- 'profile_change').
-- ============================================================================

alter type public.approval_subject_type add value 'employee_request';
