-- ============================================================================
-- Module 33: Projects
-- A lightweight entity Tasks can be grouped under. `projects` is the master
-- record, `project_members` is its roster (add/remove only, no in-place
-- edits -- same split as Company Assets/Policies). Tasks gets one new
-- nullable project_id column; Time Entries needs no new column at all since
-- "hours logged against a project" is a transitive join through task_id.
--
-- Visibility is broad-read/narrow-write: any company member can see any
-- project (name/status/owner isn't sensitive, same posture as Branches/
-- Departments/Holidays), but only admin/hr or the project's own owner can
-- write to it. Owner and admin/hr have identical edit rights, so unlike
-- Tasks (assignee vs. assigner have genuinely different allowed fields),
-- plain RLS is enough here -- no guard trigger needed on the new tables.
-- ============================================================================

create type public.project_status as enum ('active', 'on_hold', 'completed', 'archived');

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  description text,
  status public.project_status not null default 'active',
  owner_id uuid references public.profiles (id) on delete set null,
  start_date date,
  end_date date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- project_members.project_id uses cascade: membership rows are the
-- project's own children, not another entity's history reached through it
-- (same reasoning as helpdesk_ticket_messages, not asset_assignments).
create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  unique (project_id, employee_id)
);

-- Deleting a project must never delete or block-delete the tasks tagged to
-- it -- it should just untag them, same as tasks.assigned_by/reviewed_by
-- elsewhere use "set null" rather than "restrict".
alter table public.tasks
  add column project_id uuid references public.projects (id) on delete set null;

create index projects_company_id_idx on public.projects (company_id);
create index project_members_project_id_idx on public.project_members (project_id);
create index project_members_employee_id_idx on public.project_members (employee_id);
create index tasks_project_id_idx on public.tasks (project_id);

create trigger set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Widen the existing Tasks guard (0017) to also forbid the assignee from
-- retagging a task's project -- that's the assigner's authoring decision,
-- same category as title/description/priority/due_date. Additive only: no
-- other branch of this function changes.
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
        or new.project_id is distinct from old.project_id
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

-- ----------------------------------------------------------------------------
-- RLS: projects
-- ----------------------------------------------------------------------------
alter table public.projects enable row level security;

create policy "super_admin_full_access_projects"
  on public.projects for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_projects"
  on public.projects for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "members_view_own_company_projects"
  on public.projects for select
  using (company_id = public.current_company_id());

create policy "members_create_own_company_projects"
  on public.projects for insert
  with check (company_id = public.current_company_id() and owner_id = auth.uid());

create policy "owner_update_own_project"
  on public.projects for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- RLS: project_members
-- ----------------------------------------------------------------------------
alter table public.project_members enable row level security;

create policy "super_admin_full_access_project_members"
  on public.project_members for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_project_members"
  on public.project_members for all
  using (
    exists (
      select 1 from public.projects
      where id = project_members.project_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where id = project_members.project_id
        and company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "members_view_own_company_project_members"
  on public.project_members for select
  using (
    exists (
      select 1 from public.projects
      where id = project_members.project_id
        and company_id = public.current_company_id()
    )
  );

create policy "owner_manage_own_project_members"
  on public.project_members for all
  using (
    exists (select 1 from public.projects where id = project_members.project_id and owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.projects where id = project_members.project_id and owner_id = auth.uid())
  );
