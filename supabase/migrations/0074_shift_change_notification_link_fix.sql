-- QA (Script 18, Suite 3.4) found that the subject employee's shift-change
-- decision notification linked to '/attendance/team', which is manager/
-- HR-only -- a plain employee clicking it gets silently bounced back to
-- '/' by that page's own role redirect, instead of landing anywhere
-- useful. Re-declares notify_on_approval_decision() wholesale (every
-- branch copied byte-for-byte from 0071, its current authoritative
-- version) with only the shift_change branch's links changed: the
-- employee now lands on '/' (the dashboard's "My Shift" card, Module 8b
-- Phase 3, which actually shows the result), and the requesting manager's
-- own notification now points at '/shift-requests' -- their own request
-- history, showing this exact request's resolved status -- instead of
-- reusing the same generic link.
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
    when 'shift_change' then v_label := 'shift change request'; v_link := '/';
    else
      raise exception 'notify_on_approval_decision(): no handler for subject type %', new.subject_type;
  end case;

  insert into public.notifications (company_id, recipient_id, type, title, link)
  values (
    new.company_id,
    new.employee_id,
    'approval_decision',
    'Your ' || v_label || ' was ' || new.decision,
    v_link
  );

  if new.subject_type = 'shift_change' then
    insert into public.notifications (company_id, recipient_id, type, title, link)
    select
      new.company_id,
      scr.requested_by,
      'approval_decision',
      'The shift change request you submitted was ' || new.decision,
      '/shift-requests'
    from public.shift_change_requests scr
    where scr.id = new.subject_id and scr.requested_by is distinct from new.employee_id;
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Self-check: every approval_subject_type enum label must still appear as
-- a quoted literal in this function's source, same insurance pattern 0071
-- used for decide_approval().
-- ----------------------------------------------------------------------------
do $$
declare
  v_missing text;
  v_src text;
begin
  select pg_get_functiondef(p.oid) into v_src
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'notify_on_approval_decision';

  select string_agg(e.enumlabel, ', ') into v_missing
  from pg_enum e
  join pg_type t on t.oid = e.enumtypid
  where t.typname = 'approval_subject_type'
    and position(quote_literal(e.enumlabel) in v_src) = 0;

  if v_missing is not null then
    raise exception 'notify_on_approval_decision() lost branches for: %', v_missing;
  end if;
end $$;
