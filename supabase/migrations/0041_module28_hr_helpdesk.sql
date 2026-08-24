-- ============================================================================
-- Module 28: HR Helpdesk / Tickets
-- A support-ticket system: employees raise HR questions/issues, HR
-- assigns/responds/closes. Complementary to Module 27 (Employee
-- Requests) but a genuinely different shape -- Requests are formal,
-- single-decision approve/reject items; Tickets are open-ended
-- conversations. That's exactly why this does NOT integrate with the
-- Module 39 Approval Workflow Engine (no single approve/reject decision
-- point) -- it's a self-contained module, same posture as Loans/Assets/
-- Policies/Directory.
--
-- helpdesk_tickets (the case) + helpdesk_ticket_messages (the thread) --
-- the employee's initial description IS the first message, not a
-- separate description column, so there's exactly one place a ticket's
-- content lives. "on delete cascade" on ticket_id is correct here
-- (unlike the Module 18/21/24 lesson) -- messages are the ticket's own
-- children, not another entity's history reached through it, and
-- nothing in this module ever deletes a ticket (only status
-- transitions).
-- ============================================================================

create type public.ticket_category as enum ('payroll', 'benefits', 'it', 'leave', 'general', 'other');
create type public.ticket_status as enum ('open', 'in_progress', 'resolved', 'closed');

create table public.helpdesk_tickets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  category public.ticket_category not null default 'general',
  title text not null,
  status public.ticket_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index helpdesk_tickets_company_id_idx on public.helpdesk_tickets (company_id);
create index helpdesk_tickets_employee_id_idx on public.helpdesk_tickets (employee_id);
create index helpdesk_tickets_status_idx on public.helpdesk_tickets (status);
create index helpdesk_tickets_assigned_to_idx on public.helpdesk_tickets (assigned_to);

create table public.helpdesk_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.helpdesk_tickets (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index helpdesk_ticket_messages_ticket_id_idx on public.helpdesk_ticket_messages (ticket_id);

create trigger set_updated_at before update on public.helpdesk_tickets
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard: RLS row policies gate which tickets an employee can
-- reach, this gates which change is legal once they're in a row. Admin/hr
-- manage the working states (open/in_progress/resolved) and assignment
-- freely; the ticket's own employee gets a narrower self-service power --
-- close it from any non-closed state, or reopen a closed one back to
-- 'open' -- nothing else.
-- ----------------------------------------------------------------------------
create or replace function public.guard_ticket_updates()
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

  if old.employee_id = auth.uid() then
    if new.title is distinct from old.title
      or new.category is distinct from old.category
      or new.assigned_to is distinct from old.assigned_to
      or new.employee_id is distinct from old.employee_id
    then
      raise exception 'You can only close or reopen your own ticket.';
    end if;

    if old.status = 'closed' then
      if new.status <> 'open' then
        raise exception 'You can only reopen a closed ticket.';
      end if;
    else
      if new.status <> 'closed' then
        raise exception 'You can only close your own ticket, not change it to another status.';
      end if;
    end if;

    return new;
  end if;

  raise exception 'You do not have permission to update this ticket.';
end;
$$;

create trigger guard_ticket_updates
  before update on public.helpdesk_tickets
  for each row execute function public.guard_ticket_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.helpdesk_tickets enable row level security;
alter table public.helpdesk_ticket_messages enable row level security;

-- helpdesk_tickets ------------------------------------------------------------
create policy "super_admin_full_access_helpdesk_tickets"
  on public.helpdesk_tickets for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_helpdesk_tickets"
  on public.helpdesk_tickets for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_helpdesk_tickets"
  on public.helpdesk_tickets for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_helpdesk_tickets"
  on public.helpdesk_tickets for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and status = 'open'
  );

create policy "employees_update_own_helpdesk_tickets"
  on public.helpdesk_tickets for update
  using (employee_id = auth.uid())
  with check (employee_id = auth.uid());

-- helpdesk_ticket_messages (scoped via its parent ticket) --------------------
create policy "super_admin_full_access_helpdesk_ticket_messages"
  on public.helpdesk_ticket_messages for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_helpdesk_ticket_messages"
  on public.helpdesk_ticket_messages for all
  using (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.helpdesk_tickets ht
      where ht.id = helpdesk_ticket_messages.ticket_id
        and ht.company_id = public.current_company_id()
    )
  )
  with check (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.helpdesk_tickets ht
      where ht.id = helpdesk_ticket_messages.ticket_id
        and ht.company_id = public.current_company_id()
    )
  );

create policy "employees_view_own_ticket_messages"
  on public.helpdesk_ticket_messages for select
  using (
    exists (
      select 1 from public.helpdesk_tickets ht
      where ht.id = helpdesk_ticket_messages.ticket_id
        and ht.employee_id = auth.uid()
    )
  );

create policy "employees_insert_own_ticket_messages"
  on public.helpdesk_ticket_messages for insert
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.helpdesk_tickets ht
      where ht.id = helpdesk_ticket_messages.ticket_id
        and ht.employee_id = auth.uid()
        and ht.status <> 'closed'
    )
  );
