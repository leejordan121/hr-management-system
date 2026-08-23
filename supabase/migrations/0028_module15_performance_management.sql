-- ============================================================================
-- Module 15: Performance Management
-- Two related but independent pieces:
--
-- Goals: a manager assigns a measurable goal to a report (or someone sets
-- one for themselves); the employee tracks progress against it. This is
-- architecturally identical to Tasks (0017_module31_tasks.sql) -- same
-- assigner/assignee split, same column-level-guard-trigger problem (RLS
-- can gate which ROWS an actor reaches, not which COLUMNS they may change)
-- -- so the table, guard trigger, and RLS policies below are a direct copy
-- of that module's shape.
--
-- Performance Reviews: a manager/HR rates an employee across 7 fixed
-- categories (1-5 each) on a recurring cadence. Unlike Goals, there's no
-- "assignee self-updates" side -- this is authored top-down and, once
-- submitted, becomes a permanent record (same "create a new one instead of
-- editing history" philosophy as approval_decisions/audit_logs), so it
-- follows pay_runs' draft -> finalized one-way-transition precedent
-- instead. This deliberately does NOT plug into the Approval Workflow
-- Engine (0022/0025) -- that engine's sync_approval_request() trigger
-- assumes the opposite shape (an employee-submitted row awaiting a
-- decision before it takes effect); a review's write IS the terminal
-- action, there's nothing pending a decision.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Goals
-- ----------------------------------------------------------------------------
create type public.goal_status as enum ('not_started', 'in_progress', 'completed');

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  title text not null,
  description text,
  target text,
  deadline date,
  progress smallint not null default 0 check (progress between 0 and 100),
  status public.goal_status not null default 'not_started',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index goals_company_id_idx on public.goals (company_id);
create index goals_employee_id_idx on public.goals (employee_id);
create index goals_assigned_by_idx on public.goals (assigned_by);
create index goals_status_idx on public.goals (status);

create trigger set_updated_at before update on public.goals
  for each row execute function public.set_updated_at();

-- Same shape as guard_task_updates(): the assigner may edit content but not
-- reassign; the employee (if a different person) may only move
-- progress/status, not the goal's content.
create or replace function public.guard_goal_updates()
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

  if actor_role not in ('company_admin', 'hr', 'super_admin') then
    if new.assigned_by = auth.uid() then
      if new.company_id is distinct from old.company_id
        or new.employee_id is distinct from old.employee_id
        or new.assigned_by is distinct from old.assigned_by
      then
        raise exception 'You cannot reassign a goal to someone else.';
      end if;
    elsif new.employee_id = auth.uid() then
      if new.title is distinct from old.title
        or new.description is distinct from old.description
        or new.target is distinct from old.target
        or new.deadline is distinct from old.deadline
        or new.employee_id is distinct from old.employee_id
        or new.assigned_by is distinct from old.assigned_by
        or new.company_id is distinct from old.company_id
      then
        raise exception 'You can only update the progress and status of a goal assigned to you.';
      end if;
    else
      raise exception 'You do not have permission to update this goal.';
    end if;
  end if;

  return new;
end;
$$;

create trigger guard_goal_updates
  before update on public.goals
  for each row execute function public.guard_goal_updates();

alter table public.goals enable row level security;

create policy "super_admin_full_access_goals"
  on public.goals for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_goals"
  on public.goals for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employee_view_own_goals"
  on public.goals for select
  using (employee_id = auth.uid());

create policy "assigner_view_assigned_goals"
  on public.goals for select
  using (assigned_by = auth.uid());

create policy "managers_view_reports_goals"
  on public.goals for select
  using (
    exists (
      select 1 from public.profiles
      where id = goals.employee_id and manager_id = auth.uid()
    )
  );

create policy "users_can_create_goals"
  on public.goals for insert
  with check (
    company_id = public.current_company_id()
    and assigned_by = auth.uid()
    and (
      employee_id = auth.uid()
      or exists (
        select 1 from public.profiles
        where id = goals.employee_id and manager_id = auth.uid()
      )
    )
  );

create policy "employee_or_assigner_update_goals"
  on public.goals for update
  using (employee_id = auth.uid() or assigned_by = auth.uid())
  with check (employee_id = auth.uid() or assigned_by = auth.uid());

create policy "assigner_delete_own_assigned_goals"
  on public.goals for delete
  using (assigned_by = auth.uid());

-- ----------------------------------------------------------------------------
-- Performance Reviews
-- ----------------------------------------------------------------------------
create type public.performance_review_period as enum ('monthly', 'quarterly', 'half_year', 'annual');
create type public.performance_review_status as enum ('draft', 'submitted');
create type public.performance_category as enum (
  'communication', 'teamwork', 'productivity', 'attendance',
  'leadership', 'technical_skills', 'customer_service'
);

create table public.performance_reviews (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  reviewer_id uuid references public.profiles (id) on delete set null,
  period public.performance_review_period not null,
  period_start date not null,
  period_end date not null,
  status public.performance_review_status not null default 'draft',
  -- Maintained by recompute_review_score() below, not written directly by
  -- any action -- always derived from performance_review_ratings.
  overall_score numeric(3, 2),
  comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start)
);

create index performance_reviews_company_id_idx on public.performance_reviews (company_id);
create index performance_reviews_employee_id_idx on public.performance_reviews (employee_id);
create index performance_reviews_reviewer_id_idx on public.performance_reviews (reviewer_id);

create trigger set_updated_at before update on public.performance_reviews
  for each row execute function public.set_updated_at();

create table public.performance_review_ratings (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.performance_reviews (id) on delete cascade,
  category public.performance_category not null,
  rating smallint not null check (rating between 1 and 5),
  unique (review_id, category)
);

create index performance_review_ratings_review_id_idx on public.performance_review_ratings (review_id);

-- Keeps performance_reviews.overall_score in sync with its ratings --
-- same "one function maintains a parent aggregate" shape used elsewhere,
-- just scoped to this one parent/child pair.
create or replace function public.recompute_review_score()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_review_id uuid := coalesce(new.review_id, old.review_id);
begin
  update public.performance_reviews
  set overall_score = (
    select avg(rating)::numeric(3, 2) from public.performance_review_ratings
    where review_id = v_review_id
  )
  where id = v_review_id;

  return coalesce(new, old);
end;
$$;

create trigger recompute_review_score_on_insert
  after insert on public.performance_review_ratings
  for each row execute function public.recompute_review_score();
create trigger recompute_review_score_on_update
  after update on public.performance_review_ratings
  for each row execute function public.recompute_review_score();
create trigger recompute_review_score_on_delete
  after delete on public.performance_review_ratings
  for each row execute function public.recompute_review_score();

-- Once submitted, a review is a permanent record -- no one, including
-- admin/hr, can edit it further (same philosophy as approval_decisions/
-- audit_logs: create a new review instead of editing history). While still
-- draft, only the reviewer or admin/hr/super_admin may update it.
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

create trigger guard_performance_review_updates
  before update on public.performance_reviews
  for each row execute function public.guard_performance_review_updates();

alter table public.performance_reviews enable row level security;
alter table public.performance_review_ratings enable row level security;

create policy "super_admin_full_access_performance_reviews"
  on public.performance_reviews for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Split by operation, not "for all": update/delete must stay draft-only
-- even for admin/hr, matching the "permanent record" rule enforced by
-- guard_performance_review_updates() (which already blocks UPDATE on a
-- submitted row for admin/hr too) -- RLS needs the same restriction for
-- DELETE since there's no BEFORE DELETE trigger. Only super_admin (which
-- has unconditional "for all" access on every table in this codebase,
-- consistent with operating the whole platform) can remove a submitted
-- review, same as every other table here.
create policy "admin_hr_select_performance_reviews"
  on public.performance_reviews for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_insert_performance_reviews"
  on public.performance_reviews for insert
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_update_draft_performance_reviews"
  on public.performance_reviews for update
  using (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and status = 'draft'
  )
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "admin_hr_delete_draft_performance_reviews"
  on public.performance_reviews for delete
  using (
    company_id = public.current_company_id()
    and public.is_company_admin_or_hr()
    and status = 'draft'
  );

-- Split by operation (rather than one "for all" policy) because a
-- reviewer's access must narrow to draft-only for update/delete -- "for
-- all" can't express that distinction, and the guard trigger above only
-- covers UPDATE, not DELETE.
create policy "reviewer_select_own_reviews"
  on public.performance_reviews for select
  using (reviewer_id = auth.uid());

create policy "reviewer_insert_own_reviews"
  on public.performance_reviews for insert
  with check (
    company_id = public.current_company_id()
    and reviewer_id = auth.uid()
  );

create policy "reviewer_update_own_draft_reviews"
  on public.performance_reviews for update
  using (reviewer_id = auth.uid() and status = 'draft')
  with check (reviewer_id = auth.uid());

create policy "reviewer_delete_own_draft_reviews"
  on public.performance_reviews for delete
  using (reviewer_id = auth.uid() and status = 'draft');

create policy "employee_view_own_submitted_reviews"
  on public.performance_reviews for select
  using (employee_id = auth.uid() and status = 'submitted');

create policy "managers_view_reports_submitted_reviews"
  on public.performance_reviews for select
  using (
    status = 'submitted'
    and exists (
      select 1 from public.profiles
      where id = performance_reviews.employee_id and manager_id = auth.uid()
    )
  );

create policy "super_admin_full_access_performance_review_ratings"
  on public.performance_review_ratings for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_select_performance_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "admin_hr_insert_performance_review_ratings"
  on public.performance_review_ratings for insert
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "admin_hr_update_draft_performance_review_ratings"
  on public.performance_review_ratings for update
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
        and pr.status = 'draft'
    )
  )
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
    )
  );

create policy "admin_hr_delete_draft_performance_review_ratings"
  on public.performance_review_ratings for delete
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.company_id = public.current_company_id()
        and public.is_company_admin_or_hr()
        and pr.status = 'draft'
    )
  );

-- Select is unrestricted by status (a reviewer can read their own
-- submitted review's ratings too); insert/update/delete are draft-only,
-- same reasoning as the parent table's split above.
create policy "reviewer_select_own_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id and pr.reviewer_id = auth.uid()
    )
  );

create policy "reviewer_insert_own_draft_review_ratings"
  on public.performance_review_ratings for insert
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  );

create policy "reviewer_update_own_draft_review_ratings"
  on public.performance_review_ratings for update
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  )
  with check (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  );

create policy "reviewer_delete_own_draft_review_ratings"
  on public.performance_review_ratings for delete
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.reviewer_id = auth.uid()
        and pr.status = 'draft'
    )
  );

create policy "employee_view_own_submitted_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      where pr.id = performance_review_ratings.review_id
        and pr.employee_id = auth.uid()
        and pr.status = 'submitted'
    )
  );

create policy "managers_view_reports_submitted_review_ratings"
  on public.performance_review_ratings for select
  using (
    exists (
      select 1 from public.performance_reviews pr
      join public.profiles p on p.id = pr.employee_id
      where pr.id = performance_review_ratings.review_id
        and pr.status = 'submitted'
        and p.manager_id = auth.uid()
    )
  );
