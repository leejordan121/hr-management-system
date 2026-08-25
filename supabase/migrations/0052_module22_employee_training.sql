-- ============================================================================
-- Module 22: Employee Training
-- training_courses is the company-wide catalog (HR-managed); employee_training
-- is each employee's own enrollment against it, self-service with an
-- optional certificate upload on completion -- same "catalog + roster"
-- shape as Company Benefits (0022): broad read of active courses so
-- employees can browse and self-enroll, admin/hr has full oversight for
-- compliance/reporting, and no guard trigger is needed since the employee
-- (owner) and admin/hr have identical edit rights on the enrollment row --
-- no assigner/assignee split, training completion is self-reported the
-- same way Skills & Certifications (0050) already established.
--
-- course_id is "on delete restrict" -- never destroy history lesson
-- (Module 18/21/24/34/50): removing a course from the catalog must never
-- silently wipe every employee's completion record for it.
-- ============================================================================

create type public.employee_training_status as enum ('enrolled', 'completed', 'dropped');

create table public.training_courses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  instructor text,
  provider text,
  duration text,
  cost numeric(10, 2),
  start_date date,
  end_date date,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index training_courses_company_id_idx on public.training_courses (company_id);

create trigger set_updated_at before update on public.training_courses
  for each row execute function public.set_updated_at();

create table public.employee_training (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.training_courses (id) on delete restrict,
  status public.employee_training_status not null default 'enrolled',
  completion_date date,
  certificate_file_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, course_id)
);

create index employee_training_employee_id_idx on public.employee_training (employee_id);
create index employee_training_course_id_idx on public.employee_training (course_id);

create trigger set_updated_at before update on public.employee_training
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS: training_courses (catalog)
-- ----------------------------------------------------------------------------
alter table public.training_courses enable row level security;

create policy "super_admin_full_access_training_courses"
  on public.training_courses for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_training_courses"
  on public.training_courses for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "members_view_active_training_courses"
  on public.training_courses for select
  using (company_id = public.current_company_id() and is_active = true);

-- ----------------------------------------------------------------------------
-- RLS: employee_training (roster) -- mirrors employee_skills' split (0050/
-- 0051): the active-course check only applies to inserting a NEW
-- enrollment, not to updating one already in progress, so a course being
-- deactivated later never blocks an employee from marking their own
-- enrollment complete.
-- ----------------------------------------------------------------------------
alter table public.employee_training enable row level security;

create policy "super_admin_full_access_employee_training"
  on public.employee_training for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_view_employee_training"
  on public.employee_training for select
  using (
    exists (
      select 1 from public.profiles
      where id = employee_training.employee_id and company_id = public.current_company_id()
    )
    and public.is_company_admin_or_hr()
  );

create policy "admin_hr_manage_employee_training"
  on public.employee_training for all
  using (
    exists (
      select 1 from public.profiles
      where id = employee_training.employee_id and company_id = public.current_company_id()
    )
    and public.is_company_admin_or_hr()
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = employee_training.employee_id and company_id = public.current_company_id()
    )
    and public.is_company_admin_or_hr()
  );

create policy "employees_view_own_training"
  on public.employee_training for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_training"
  on public.employee_training for insert
  with check (
    employee_id = auth.uid()
    and exists (
      select 1 from public.training_courses
      where id = employee_training.course_id
        and company_id = public.current_company_id()
        and is_active = true
    )
  );

create policy "employees_update_own_training"
  on public.employee_training for update
  using (employee_id = auth.uid())
  with check (employee_id = auth.uid());

-- Only an enrollment that hasn't been completed can be withdrawn -- a
-- completed (or dropped) record is closed history, same principle as
-- benefit_claims never being deletable once reviewed.
create policy "employees_delete_own_enrolled_training"
  on public.employee_training for delete
  using (employee_id = auth.uid() and status = 'enrolled');

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<employee_id>/<file>,
-- same convention as certifications/employee-documents/resumes.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('training-certificates', 'training-certificates', false)
on conflict (id) do nothing;

create policy "employees_can_manage_own_training_certificate_files"
  on storage.objects for all
  using (
    bucket_id = 'training-certificates'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  )
  with check (
    bucket_id = 'training-certificates'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "admin_hr_can_read_training_certificate_files"
  on storage.objects for select
  using (
    bucket_id = 'training-certificates'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_training_certificate_storage"
  on storage.objects for all
  using (bucket_id = 'training-certificates' and public.is_super_admin())
  with check (bucket_id = 'training-certificates' and public.is_super_admin());
