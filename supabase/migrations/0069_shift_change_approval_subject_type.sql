-- ============================================================================
-- Shift Management enhancement: adds 'shift_change' as the Approval
-- Workflow Engine's 8th subject type, same two-migration split as every
-- prior addition (0039/0040 for employee_request, 0045/0046 for
-- benefit_claim): Postgres won't let a newly-added enum value be used in
-- the same transaction that adds it, so this tiny migration only extends
-- the enum; the actual table/guard/RLS/engine-patch migration follows
-- once this is confirmed applied.
-- ============================================================================

alter type public.approval_subject_type add value 'shift_change';
