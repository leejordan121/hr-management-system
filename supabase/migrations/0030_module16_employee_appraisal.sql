-- ============================================================================
-- Module 16: Employee Appraisal
-- Extends Module 15's Performance Reviews (0028/0029) rather than
-- introducing new tables: adds the employee-side comment the spec calls
-- for ("manager comments and employee comments should both be
-- supported"), plus a per-employee appraisal-history view on top of the
-- existing data (see the Employee Profile page's new "Appraisals" tab,
-- app-layer only, no migration needed for that part).
--
-- A submitted review is otherwise fully immutable, even for admin/hr
-- (0028's guard_performance_review_updates()). This carves out exactly
-- one exception: the review's own employee may set/edit their own
-- employee_comments column on their own submitted review -- nothing else
-- about the row, and only that one column, and only that one actor.
-- ============================================================================

alter table public.performance_reviews add column employee_comments text;

create policy "employee_update_own_review_comments"
  on public.performance_reviews for update
  using (employee_id = auth.uid() and status = 'submitted')
  with check (employee_id = auth.uid());

create or replace function public.guard_performance_review_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  if old.status = 'submitted' then
    -- Carve-out: the review's own employee may change ONLY
    -- employee_comments on their own already-submitted review. Any other
    -- actor, or any other column touched (including by the employee
    -- themself), falls through to the same permanent-record rejection as
    -- before.
    if new.employee_id = auth.uid() and old.employee_id = auth.uid()
      and new.company_id is not distinct from old.company_id
      and new.employee_id is not distinct from old.employee_id
      and new.reviewer_id is not distinct from old.reviewer_id
      and new.period is not distinct from old.period
      and new.period_start is not distinct from old.period_start
      and new.period_end is not distinct from old.period_end
      and new.status is not distinct from old.status
      and new.overall_score is not distinct from old.overall_score
      and new.comments is not distinct from old.comments
    then
      return new;
    end if;

    raise exception 'A submitted performance review cannot be modified.';
  end if;

  select role into actor_role from public.profiles where id = auth.uid();

  if actor_role in ('company_admin', 'hr', 'super_admin') then
    return new;
  end if;

  if new.reviewer_id = auth.uid() and old.reviewer_id = auth.uid() then
    return new;
  end if;

  raise exception 'You do not have permission to update this performance review.';
end;
$$;
