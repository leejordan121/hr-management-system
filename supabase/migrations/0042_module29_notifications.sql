-- ============================================================================
-- Module 29: Internal Notifications
-- A unified in-app notification center. Populated entirely by new,
-- purely additive AFTER INSERT/UPDATE triggers on the source tables --
-- none of them touch those tables' own existing triggers, guard
-- functions, or RLS; a new trigger is a parallel side effect, not a
-- modification.
--
-- notify_on_approval_decision() is the force-multiplier: approval_decisions
-- is the single table every decision across Leave/Expenses/Offboarding/
-- Time Entries/Profile Changes/Employee Requests already funnels through
-- (decide_approval(), Module 39/27) -- one trigger there covers all six
-- subject types' decisions at once.
-- ============================================================================

create type public.notification_type as enum (
  'approval_decision', 'policy_published', 'asset_assigned',
  'ticket_message', 'ticket_status_changed', 'announcement'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_recipient_id_is_read_idx on public.notifications (recipient_id, is_read);
create index notifications_company_id_idx on public.notifications (company_id);

-- ----------------------------------------------------------------------------
-- Column-level guard: the recipient may only flip is_read, nothing else.
-- ----------------------------------------------------------------------------
create or replace function public.guard_notification_updates()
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

  select role into actor_role from public.profiles where id = auth.uid();

  if actor_role in ('company_admin', 'hr') or actor_role = 'super_admin' then
    return new;
  end if;

  if old.recipient_id = auth.uid() then
    if new.company_id is distinct from old.company_id
      or new.recipient_id is distinct from old.recipient_id
      or new.type is distinct from old.type
      or new.title is distinct from old.title
      or new.body is distinct from old.body
      or new.link is distinct from old.link
    then
      raise exception 'You can only mark a notification read or unread.';
    end if;
    return new;
  end if;

  raise exception 'You do not have permission to update this notification.';
end;
$$;

create trigger guard_notification_updates
  before update on public.notifications
  for each row execute function public.guard_notification_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.notifications enable row level security;

create policy "super_admin_full_access_notifications"
  on public.notifications for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_notifications"
  on public.notifications for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_notifications"
  on public.notifications for select
  using (recipient_id = auth.uid());

create policy "employees_update_own_notifications"
  on public.notifications for update
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Trigger 1: every approval decision (Leave/Expenses/Offboarding/Time
-- Entries/Profile Changes/Employee Requests all funnel through this one
-- table via decide_approval()).
-- ----------------------------------------------------------------------------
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

create trigger notify_on_approval_decision
  after insert on public.approval_decisions
  for each row execute function public.notify_on_approval_decision();

-- ----------------------------------------------------------------------------
-- Trigger 2: a policy is published -- fan-out to every eligible employee.
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_policy_published()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and old.status is distinct from new.status then
    insert into public.notifications (company_id, recipient_id, type, title, link)
    select new.company_id, p.id, 'policy_published', 'New policy published: ' || new.title, '/policies'
    from public.profiles p
    where p.company_id = new.company_id
      and p.employee_status in ('active', 'probation', 'on_leave');
  end if;

  return new;
end;
$$;

create trigger notify_on_policy_published
  after update on public.company_policies
  for each row execute function public.notify_on_policy_published();

-- ----------------------------------------------------------------------------
-- Trigger 3: an asset is assigned to an employee.
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_asset_assigned()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_asset_name text;
begin
  select company_id, name into v_company_id, v_asset_name
  from public.company_assets where id = new.asset_id;

  insert into public.notifications (company_id, recipient_id, type, title, link)
  values (v_company_id, new.employee_id, 'asset_assigned', 'Asset assigned to you: ' || v_asset_name, '/assets');

  return new;
end;
$$;

create trigger notify_on_asset_assigned
  after insert on public.asset_assignments
  for each row execute function public.notify_on_asset_assigned();

-- ----------------------------------------------------------------------------
-- Trigger 4: a new message on a helpdesk ticket -- notify whichever side
-- didn't send it (the assignee if the employee wrote it and it has one,
-- otherwise the ticket's own employee).
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_ticket_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ticket public.helpdesk_tickets%rowtype;
  v_recipient uuid;
begin
  select * into v_ticket from public.helpdesk_tickets where id = new.ticket_id;

  if new.sender_id = v_ticket.employee_id then
    v_recipient := v_ticket.assigned_to;
  else
    v_recipient := v_ticket.employee_id;
  end if;

  if v_recipient is not null then
    insert into public.notifications (company_id, recipient_id, type, title, link)
    values (v_ticket.company_id, v_recipient, 'ticket_message', 'New reply on: ' || v_ticket.title, '/helpdesk/' || v_ticket.id);
  end if;

  return new;
end;
$$;

create trigger notify_on_ticket_message
  after insert on public.helpdesk_ticket_messages
  for each row execute function public.notify_on_ticket_message();

-- ----------------------------------------------------------------------------
-- Trigger 5: a ticket's status changes -- notify the ticket's own employee.
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_ticket_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from new.status then
    insert into public.notifications (company_id, recipient_id, type, title, link)
    values (
      new.company_id, new.employee_id, 'ticket_status_changed',
      'Ticket "' || new.title || '" is now ' || replace(new.status::text, '_', ' '),
      '/helpdesk/' || new.id
    );
  end if;

  return new;
end;
$$;

create trigger notify_on_ticket_status_change
  after update on public.helpdesk_tickets
  for each row execute function public.notify_on_ticket_status_change();

-- ----------------------------------------------------------------------------
-- Trigger 6: a new announcement -- fan-out to every employee in scope,
-- using the same nullable branch/department matching rule as Holidays
-- (see src/lib/holidays/resolve-holidays.ts's appliesToEmployee: a null
-- branch_id/department_id means "applies company-wide").
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_announcement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (company_id, recipient_id, type, title, link)
  select new.company_id, p.id, 'announcement', 'New announcement: ' || new.title, '/company/announcements'
  from public.profiles p
  where p.company_id = new.company_id
    and p.employee_status in ('active', 'probation', 'on_leave')
    and (new.branch_id is null or new.branch_id = p.branch_id)
    and (new.department_id is null or new.department_id = p.department_id);

  return new;
end;
$$;

create trigger notify_on_announcement
  after insert on public.announcements
  for each row execute function public.notify_on_announcement();
