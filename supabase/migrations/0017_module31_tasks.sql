-- ============================================================================
-- Module 31: Tasks
-- A task has an assignee and whoever assigned it. Anyone can create a task
-- for themselves; a manager can also assign one to a direct report;
-- company_admin/hr can assign to anyone in the company. Whoever assigned a
-- task (assigned_by) can edit its content and delete it; the assignee can
-- always move it through status (todo -> in_progress -> done) but can only
-- edit its content if they assigned it to themselves -- otherwise they're
-- working someone else's assignment, not authoring it.
-- ============================================================================

create type public.task_status as enum ('todo', 'in_progress', 'done');
create type public.task_priority as enum ('low', 'medium', 'high');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  assignee_id uuid not null references public.profiles (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  title text not null,
  description text,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_company_id_idx on public.tasks (company_id);
create index tasks_assignee_id_idx on public.tasks (assignee_id);
create index tasks_assigned_by_idx on public.tasks (assigned_by);
create index tasks_status_idx on public.tasks (status);

create trigger set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard, same class of problem as guard_expense_updates: RLS
-- row policies can gate which rows an assignee/assigner can touch, but not
-- which columns. Also stamps completed_at whenever status moves to/from
-- 'done', so callers don't have to manage it themselves.
-- ----------------------------------------------------------------------------
create or replace function public.guard_task_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  if auth.role() = 'service_role' then
    new.completed_at := case when new.status = 'done' then coalesce(new.completed_at, now()) end;
    return new;
  end if;

  select role into actor_role from public.profiles where id = auth.uid();

  if actor_role not in ('company_admin', 'hr', 'super_admin') then
    if new.assigned_by = auth.uid() then
      if new.company_id is distinct from old.company_id
        or new.assignee_id is distinct from old.assignee_id
        or new.assigned_by is distinct from old.assigned_by
      then
        raise exception 'You cannot reassign a task to someone else.';
      end if;
    elsif new.assignee_id = auth.uid() then
      if new.title is distinct from old.title
        or new.description is distinct from old.description
        or new.priority is distinct from old.priority
        or new.due_date is distinct from old.due_date
        or new.assignee_id is distinct from old.assignee_id
        or new.assigned_by is distinct from old.assigned_by
        or new.company_id is distinct from old.company_id
      then
        raise exception 'You can only update the status of a task assigned to you.';
      end if;
    else
      raise exception 'You do not have permission to update this task.';
    end if;
  end if;

  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at := now();
  elsif new.status is distinct from 'done' then
    new.completed_at := null;
  end if;

  return new;
end;
$$;

create trigger guard_task_updates
  before update on public.tasks
  for each row execute function public.guard_task_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.tasks enable row level security;

create policy "super_admin_full_access_tasks"
  on public.tasks for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_tasks"
  on public.tasks for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "assignee_view_own_tasks"
  on public.tasks for select
  using (assignee_id = auth.uid());

create policy "assigner_view_assigned_tasks"
  on public.tasks for select
  using (assigned_by = auth.uid());

create policy "managers_view_reports_tasks"
  on public.tasks for select
  using (
    exists (
      select 1 from public.profiles
      where id = tasks.assignee_id and manager_id = auth.uid()
    )
  );

create policy "users_can_create_tasks"
  on public.tasks for insert
  with check (
    company_id = public.current_company_id()
    and assigned_by = auth.uid()
    and (
      assignee_id = auth.uid()
      or exists (
        select 1 from public.profiles
        where id = tasks.assignee_id and manager_id = auth.uid()
      )
    )
  );

create policy "assignee_or_assigner_update_tasks"
  on public.tasks for update
  using (assignee_id = auth.uid() or assigned_by = auth.uid())
  with check (assignee_id = auth.uid() or assigned_by = auth.uid());

create policy "assigner_delete_own_assigned_tasks"
  on public.tasks for delete
  using (assigned_by = auth.uid());
