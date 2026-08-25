-- ============================================================================
-- Module 34: Skills & Certifications
-- Two related but independent entities, presented together as one employee
-- profile section (like the module's own name suggests) but modeled as
-- separate tables since they have nothing structurally in common: Skills is
-- a catalog + roster (company-wide skill list, employees self-tag with a
-- proficiency level -- same "catalog + roster" split as Company Assets/
-- Benefits/Policies); Certifications is a plain per-employee record with an
-- optional file and an expiry date, closer in shape to Employee Documents
-- (0005) but self-service rather than HR-uploaded, and with a distinct
-- purpose (renewal tracking) that Employee Documents' generic
-- 'certificate'/'qualification' document_type values were never meant to
-- carry structured expiry-based compliance reporting for.
--
-- No guard trigger on either roster table: the employee (owner) and
-- admin/hr have identical edit rights on the employee's own self-reported
-- data, no assigner/assignee split -- same "RLS alone is enough" shape as
-- Promotions/Salary Components/Projects. Certification status (active/
-- expiring soon/expired) is deliberately not a stored column -- it's
-- derived from expiry_date vs today() at render time, so it can never go
-- stale the way a stored status would the day after expiry passes
-- unnoticed.
-- ============================================================================

create type public.skill_category as enum ('technical', 'soft', 'language', 'other');
create type public.proficiency_level as enum ('beginner', 'intermediate', 'advanced', 'expert');

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  category public.skill_category not null default 'other',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name)
);

create index skills_company_id_idx on public.skills (company_id);

create trigger set_updated_at before update on public.skills
  for each row execute function public.set_updated_at();

-- skill_id is "on delete restrict" -- never destroy history lesson (Module
-- 18/21): removing a skill from the catalog must never silently wipe every
-- employee's record of having it. The catalog delete action catches 23503
-- and can't succeed while any employee_skills row references it, same
-- pattern as company_policies/company_assets/benefit_plans.
create table public.employee_skills (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete restrict,
  proficiency_level public.proficiency_level not null default 'intermediate',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, skill_id)
);

create index employee_skills_employee_id_idx on public.employee_skills (employee_id);
create index employee_skills_skill_id_idx on public.employee_skills (skill_id);

create trigger set_updated_at before update on public.employee_skills
  for each row execute function public.set_updated_at();

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  issuing_organization text,
  credential_id text,
  issue_date date,
  expiry_date date,
  certificate_file_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index certifications_company_id_idx on public.certifications (company_id);
create index certifications_employee_id_idx on public.certifications (employee_id);
create index certifications_expiry_date_idx on public.certifications (expiry_date);

create trigger set_updated_at before update on public.certifications
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS: skills (catalog)
-- ----------------------------------------------------------------------------
alter table public.skills enable row level security;

create policy "super_admin_full_access_skills"
  on public.skills for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_skills"
  on public.skills for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

-- Broad read of active skills for everyone (need to browse the catalog to
-- add one to their own profile); admin/hr's separate full-access policy
-- above already covers inactive ones for catalog management.
create policy "members_view_active_company_skills"
  on public.skills for select
  using (company_id = public.current_company_id() and is_active = true);

-- ----------------------------------------------------------------------------
-- RLS: employee_skills (roster)
-- ----------------------------------------------------------------------------
alter table public.employee_skills enable row level security;

create policy "super_admin_full_access_employee_skills"
  on public.employee_skills for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_view_employee_skills"
  on public.employee_skills for select
  using (
    exists (
      select 1 from public.profiles
      where id = employee_skills.employee_id and company_id = public.current_company_id()
    )
    and public.is_company_admin_or_hr()
  );

create policy "employees_view_own_skills"
  on public.employee_skills for select
  using (employee_id = auth.uid());

-- The active-skill check only applies to inserting a NEW row -- an
-- employee editing proficiency/notes on a skill they already added must
-- still be able to, even if the catalog entry is deactivated later.
create policy "employees_insert_own_skill"
  on public.employee_skills for insert
  with check (
    employee_id = auth.uid()
    and exists (
      select 1 from public.skills
      where id = employee_skills.skill_id
        and company_id = public.current_company_id()
        and is_active = true
    )
  );

create policy "employees_update_own_skill"
  on public.employee_skills for update
  using (employee_id = auth.uid())
  with check (employee_id = auth.uid());

create policy "employees_delete_own_skill"
  on public.employee_skills for delete
  using (employee_id = auth.uid());

-- ----------------------------------------------------------------------------
-- RLS: certifications
-- ----------------------------------------------------------------------------
alter table public.certifications enable row level security;

create policy "super_admin_full_access_certifications"
  on public.certifications for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_view_certifications"
  on public.certifications for select
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_manage_own_certifications"
  on public.certifications for all
  using (employee_id = auth.uid())
  with check (employee_id = auth.uid() and company_id = public.current_company_id());

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<employee_id>/<file>,
-- same convention as employee-documents/resumes.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('certifications', 'certifications', false)
on conflict (id) do nothing;

create policy "employees_can_manage_own_certification_files"
  on storage.objects for all
  using (
    bucket_id = 'certifications'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  )
  with check (
    bucket_id = 'certifications'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "admin_hr_can_read_certification_files"
  on storage.objects for select
  using (
    bucket_id = 'certifications'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_certifications_storage"
  on storage.objects for all
  using (bucket_id = 'certifications' and public.is_super_admin())
  with check (bucket_id = 'certifications' and public.is_super_admin());
