-- ============================================================================
-- Module 18: Recruitment / Hiring
-- An ATS module: HR posts job positions and manages candidates through a
-- fixed hiring pipeline. No candidate self-service portal and no manager
-- review step exist in the spec -- this is strictly an HR-facing tool,
-- same "HR manages, RLS alone is enough" shape as Holidays/Announcements/
-- Salary Components (no guard trigger needed on either table: no
-- assigner/assignee split, and a candidate's pipeline status is freely
-- settable both forward and backward, same as Tasks' status).
--
-- "Hired" is recorded as a pipeline status only -- actually provisioning
-- an employee account stays a separate, manual step via the existing
-- "Add employee" flow (Module 4). Building automatic conversion would
-- mean changing inviteEmployee's return shape for a feature the spec
-- never asked for.
--
-- employment_type reuses the existing public.employment_type enum from
-- Module 4/5 rather than duplicating it.
-- ============================================================================

create table public.job_positions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null,
  department_id uuid references public.departments (id) on delete set null,
  location text,
  employment_type public.employment_type,
  salary_range_min numeric(12, 2),
  salary_range_max numeric(12, 2),
  description text,
  requirements text,
  skills text,
  hiring_manager_id uuid references public.profiles (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (salary_range_max is null or salary_range_min is null or salary_range_max >= salary_range_min)
);

create index job_positions_company_id_idx on public.job_positions (company_id);
create index job_positions_department_id_idx on public.job_positions (department_id);

create trigger set_updated_at before update on public.job_positions
  for each row execute function public.set_updated_at();

create type public.candidate_status as enum (
  'applied', 'screening', 'interview', 'second_interview', 'offer',
  'hired', 'rejected', 'withdrawn', 'on_hold'
);

create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  job_position_id uuid not null references public.job_positions (id) on delete cascade,
  name text not null,
  email text not null,
  phone text,
  resume_path text,
  skills text,
  experience text,
  education text,
  source text,
  interview_notes text,
  status public.candidate_status not null default 'applied',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index candidates_company_id_idx on public.candidates (company_id);
create index candidates_job_position_id_idx on public.candidates (job_position_id);
create index candidates_status_idx on public.candidates (status);

create trigger set_updated_at before update on public.candidates
  for each row execute function public.set_updated_at();

alter table public.job_positions enable row level security;
alter table public.candidates enable row level security;

create policy "super_admin_full_access_job_positions"
  on public.job_positions for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_job_positions"
  on public.job_positions for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "super_admin_full_access_candidates"
  on public.candidates for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_candidates"
  on public.candidates for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<candidate_id>/<file>.
-- No candidate-side policy -- candidates never authenticate in this system.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', false)
on conflict (id) do nothing;

create policy "admin_hr_full_access_resumes_storage"
  on storage.objects for all
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_resumes_storage"
  on storage.objects for all
  using (bucket_id = 'resumes' and public.is_super_admin())
  with check (bucket_id = 'resumes' and public.is_super_admin());
