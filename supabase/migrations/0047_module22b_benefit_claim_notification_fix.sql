-- ============================================================================
-- Module 22 follow-on fix: notify_on_approval_decision() (0042) maps every
-- approval_subject_type to a notification label/link via a bare `case ...
-- end case` with no `else` -- it was written knowing about the six subject
-- types that existed at the time (including 'employee_request', added
-- before Module 29 shipped), but 'benefit_claim' didn't exist yet, so it
-- has no branch for it. Approving or rejecting a claim inserts into
-- approval_decisions inside decide_approval(), which fires this trigger and
-- hits the unmatched case with no else -- Postgres raises "case not found",
-- surfaced to the reviewer as an opaque error instead of a decision.
--
-- Narrow, additive fix: one more `when` branch. No other line changes.
-- ============================================================================

create or replace function public.notify_on_approval_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_label text;
  v_link text;
begin
  case new.subject_type
    when 'leave_request' then v_label := 'leave request'; v_link := '/leave';
    when 'expense' then v_label := 'expense'; v_link := '/expenses';
    when 'time_entry' then v_label := 'time entry'; v_link := '/time-entries';
    when 'offboarding' then v_label := 'offboarding request'; v_link := '/offboarding';
    when 'profile_change' then v_label := 'profile change request'; v_link := '/profile';
    when 'employee_request' then v_label := 'request'; v_link := '/requests';
    when 'benefit_claim' then v_label := 'benefit claim'; v_link := '/benefits';
  end case;

  insert into public.notifications (company_id, recipient_id, type, title, link)
  values (
    new.company_id,
    new.employee_id,
    'approval_decision',
    'Your ' || v_label || ' was ' || new.decision,
    v_link
  );

  return new;
end;
$$;
