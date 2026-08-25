-- ============================================================================
-- Module 23: Employee Referrals
-- An employee's front door into Recruitment (Module 18): they refer a
-- candidate for an open position, HR reviews the referral, and either
-- converts it into a real `candidates` row (starting the actual hiring
-- pipeline) or declines it. The referral row keeps a nullable candidate_id
-- link once converted, so the referrer can follow the resulting pipeline
-- status read-only from their own page.
--
-- Deliberately NOT wired into the Approval Workflow Engine, unlike Time
-- Entries/Employee Requests/Benefit Claims: every existing engine subject
-- type approves/rejects a decision on a row that already fully exists --
-- "converting" a referral instead CREATES a brand-new `candidates` row,
-- which is a structurally bigger side effect than any existing engine
-- branch performs (profile_change's approve branch UPDATEs an existing
-- profiles row; this would INSERT a new one in a different table
-- entirely). Recruitment (0033) itself is also explicitly "HR manages,
-- RLS alone is enough" with no engine involvement, so a bespoke two-step
-- admin action (insert candidate, then update the referral) matches that
-- module's own established shape more closely than stretching the shared
-- engine to cover a new kind of side effect.
--
-- Same draft -> submitted -> converted/declined shape as Employee Requests,
-- reviewed by company_admin/hr only -- no manager-of-record tier, matching
-- Recruitment's own "no manager review step" design note.
-- ============================================================================

create type public.employee_referral_status as enum ('draft', 'submitted', 'converted', 'declined');

create table public.employee_referrals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  job_position_id uuid not null references public.job_positions (id) on delete restrict,
  candidate_name text not null,
  candidate_email text not null,
  candidate_phone text,
  resume_path text,
  notes text,
  status public.employee_referral_status not null default 'draft',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  candidate_id uuid references public.candidates (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employee_referrals_company_id_idx on public.employee_referrals (company_id);
create index employee_referrals_referrer_id_idx on public.employee_referrals (referrer_id);
create index employee_referrals_job_position_id_idx on public.employee_referrals (job_position_id);
create index employee_referrals_status_idx on public.employee_referrals (status);

create trigger set_updated_at before update on public.employee_referrals
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Column-level guard, same class of problem as guard_employee_request_updates:
-- RLS row policies gate which rows the referrer can touch, not which
-- columns, and the draft/submitted/converted/declined state machine can't
-- be expressed by row policies at all.
-- ----------------------------------------------------------------------------
create or replace function public.guard_employee_referral_updates()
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

  if new.referrer_id = auth.uid() then
    if old.status = 'draft' then
      if new.status not in ('draft', 'submitted') then
        raise exception 'You can only submit a draft referral, not set another status.';
      end if;
      return new;
    end if;

    if old.status = 'submitted' then
      if new.status <> 'draft'
        or new.job_position_id is distinct from old.job_position_id
        or new.candidate_name is distinct from old.candidate_name
        or new.candidate_email is distinct from old.candidate_email
        or new.candidate_phone is distinct from old.candidate_phone
        or new.resume_path is distinct from old.resume_path
        or new.notes is distinct from old.notes
      then
        raise exception 'You can only withdraw a submitted referral back to draft.';
      end if;
      return new;
    end if;

    raise exception 'You cannot edit this referral once it has been reviewed.';
  end if;

  raise exception 'You do not have permission to update this referral.';
end;
$$;

create trigger guard_employee_referral_updates
  before update on public.employee_referrals
  for each row execute function public.guard_employee_referral_updates();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.employee_referrals enable row level security;

create policy "super_admin_full_access_employee_referrals"
  on public.employee_referrals for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_employee_referrals"
  on public.employee_referrals for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_own_employee_referrals"
  on public.employee_referrals for select
  using (referrer_id = auth.uid());

create policy "employees_insert_own_employee_referral"
  on public.employee_referrals for insert
  with check (
    referrer_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
  );

create policy "employees_update_own_draft_or_submitted_employee_referral"
  on public.employee_referrals for update
  using (referrer_id = auth.uid() and status in ('draft', 'submitted'))
  with check (referrer_id = auth.uid() and company_id = public.current_company_id());

create policy "employees_delete_own_draft_employee_referral"
  on public.employee_referrals for delete
  using (referrer_id = auth.uid() and status = 'draft');

-- ----------------------------------------------------------------------------
-- Additive widening: employees need to browse open positions to refer
-- someone for one. job_positions (0033) previously had no employee-facing
-- select policy at all -- this only ADDS visibility (RLS policies for the
-- same command are OR'd together), it can't narrow what admin/hr already
-- see, so it's safe to add without touching either existing policy.
-- ----------------------------------------------------------------------------
create policy "employees_view_active_job_positions"
  on public.job_positions for select
  using (company_id = public.current_company_id() and is_active = true);

-- ----------------------------------------------------------------------------
-- Storage: referral resumes reuse the existing "resumes" bucket (0033) but
-- under a distinct <company_id>/referrals/<referrer_id>/<file> path, so
-- they never collide with candidates' <company_id>/<candidate_id>/<file>
-- paths. Admin/hr already have full access to the whole bucket under their
-- company_id prefix via 0033's existing policy -- only the employee-facing
-- policies are new here.
-- ----------------------------------------------------------------------------
create policy "employees_can_upload_own_referral_resumes"
  on storage.objects for insert
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = 'referrals'
    and (storage.foldername(name))[3] = auth.uid()::text
  );

create policy "employees_can_read_own_referral_resumes"
  on storage.objects for select
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[2] = 'referrals'
    and (storage.foldername(name))[3] = auth.uid()::text
  );

create policy "employees_can_delete_own_referral_resumes"
  on storage.objects for delete
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[2] = 'referrals'
    and (storage.foldername(name))[3] = auth.uid()::text
  );
