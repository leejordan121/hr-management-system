-- ============================================================================
-- Bug fix found during live verification of 0025: withdrawing a pending
-- date-of-birth change request DELETEs the profile_change_requests row (by
-- design -- see 0025's comment: withdrawal is a delete of the still-pending
-- row, not a status transition, unlike every other subject_type which
-- transitions to a terminal status instead of ever being deleted).
-- sync_approval_request() only has triggers wired up for INSERT/UPDATE on
-- profile_change_requests, so that DELETE never fires any cleanup -- the
-- matching approval_requests row is orphaned forever, permanently inflating
-- the "Pending approvals" count and leaving a dead entry in the /approvals
-- inbox that errors if anyone tries to act on it (decide_approval's update
-- affects 0 rows and raises "already decided").
-- ============================================================================

create or replace function public.cleanup_approval_request_on_profile_change_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.approval_requests
  where subject_type = 'profile_change' and subject_id = old.id;
  return old;
end;
$$;

create trigger sync_approval_request_on_delete
  after delete on public.profile_change_requests
  for each row execute function public.cleanup_approval_request_on_profile_change_delete();

-- One-time cleanup of any orphans already created before this fix (e.g. from
-- withdrawals during 0025's own verification pass).
delete from public.approval_requests
where subject_type = 'profile_change'
  and subject_id not in (select id from public.profile_change_requests);
