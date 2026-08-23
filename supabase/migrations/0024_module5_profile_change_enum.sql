-- ============================================================================
-- Module 5 follow-up: adds the new subject_type value for the profile
-- date-of-birth change-approval flow built in 0025. Postgres won't let a
-- newly-added enum value be used in the same transaction that adds it, so
-- this is a separate, tiny migration that must be applied (and committed)
-- before 0025.
-- ============================================================================

alter type public.approval_subject_type add value 'profile_change';
