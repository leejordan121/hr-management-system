-- ============================================================================
-- Module 22 follow-on: Benefit Claims
-- Adds 'benefit_claim' as the Approval Workflow Engine's 7th subject type,
-- same two-migration split as Module 27's 'employee_request' (0039/0040):
-- Postgres won't let a newly-added enum value be used in the same
-- transaction that adds it, so this tiny migration only extends the enum;
-- the actual table/guard/RLS/engine-patch migration follows once this is
-- confirmed applied.
-- ============================================================================

alter type public.approval_subject_type add value 'benefit_claim';
