-- ============================================================================
-- Module 4/5: Employee Directory + Employee Profile
-- The directory (Module 4) just lists profile fields, so it can't be built
-- without the fields Module 5 (Employee Profile) defines — this migration
-- covers both. Keeps `full_name` as the single display name (already wired
-- through nav/dashboards/department-head pickers); the spec's
-- first/middle/last/preferred split is deferred rather than duplicating name
-- storage and risking the two falling out of sync.
-- ============================================================================

create type public.employment_type as enum (
  'full_time',
  'part_time',
  'contract',
  'temporary',
  'intern',
  'freelancer',
  'consultant'
);

create type public.employee_status as enum (
  'active',
  'probation',
  'on_leave',
  'suspended',
  'resigned',
  'terminated',
  'retired',
  'archived'
);

alter table public.profiles
  add column employee_number text,
  add column job_title text,
  add column avatar_url text,
  add column phone text,
  add column gender text,
  add column date_of_birth date,
  add column nationality text,
  add column address_line1 text,
  add column city text,
  add column country text,
  add column emergency_contact_name text,
  add column emergency_contact_phone text,
  add column employment_type public.employment_type,
  add column employee_status public.employee_status not null default 'active',
  add column joining_date date,
  add column confirmation_date date,
  add column probation_end_date date,
  add column contract_start_date date,
  add column contract_end_date date,
  add column work_location text,
  add constraint profiles_employee_number_unique_per_company
    unique (company_id, employee_number);

create index profiles_employee_status_idx on public.profiles (employee_status);
create index profiles_employment_type_idx on public.profiles (employment_type);

-- ----------------------------------------------------------------------------
-- Avatar storage (same pattern as company logos, but each user manages their
-- own folder: avatars/<user_id>/...). Public read, since avatars show up
-- throughout the UI (directory, nav, department heads, etc.).
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "public_read_avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "users_can_upload_own_avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users_can_update_own_avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users_can_delete_own_avatar"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Scoped to the target user's own company (not just "any admin/hr"),
-- otherwise an HR user at Company A could write into Company B's avatars.
create policy "admin_hr_can_manage_company_avatars"
  on storage.objects for all
  using (
    bucket_id = 'avatars'
    and public.is_company_admin_or_hr()
    and exists (
      select 1 from public.profiles
      where id = ((storage.foldername(name))[1])::uuid
        and company_id = public.current_company_id()
    )
  )
  with check (
    bucket_id = 'avatars'
    and public.is_company_admin_or_hr()
    and exists (
      select 1 from public.profiles
      where id = ((storage.foldername(name))[1])::uuid
        and company_id = public.current_company_id()
    )
  );
