-- ============================================================================
-- Module 3: Company Management
-- Extends `companies` with the full profile fields from the spec. `branches`
-- and `departments` already exist with full CRUD RLS from Module 1 — this
-- module is mostly UI on top of that, plus company logo storage.
-- ============================================================================

alter table public.companies
  add column legal_name text,
  add column logo_url text,
  add column registration_number text,
  add column tax_number text,
  add column industry text,
  add column company_type text,
  add column website text,
  add column email text,
  add column phone text,
  add column address_line1 text,
  add column city text,
  add column state_province text,
  add column postal_code text,
  add column country text,
  add column timezone text not null default 'UTC',
  add column currency text not null default 'USD',
  add column date_format text not null default 'YYYY-MM-DD',
  add column fiscal_year_start_month smallint not null default 1
    constraint companies_fiscal_year_start_month_range check (fiscal_year_start_month between 1 and 12),
  add column description text;

-- ----------------------------------------------------------------------------
-- Company logo storage
-- Public read (logos are displayed all over the UI, not sensitive); writes
-- restricted to company_admin/hr of the matching company, keyed by storing
-- objects under `<company_id>/...` in the bucket.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('company-logos', 'company-logos', true)
on conflict (id) do nothing;

create policy "public_read_company_logos"
  on storage.objects for select
  using (bucket_id = 'company-logos');

create policy "admin_hr_can_upload_company_logo"
  on storage.objects for insert
  with check (
    bucket_id = 'company-logos'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "admin_hr_can_update_company_logo"
  on storage.objects for update
  using (
    bucket_id = 'company-logos'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'company-logos'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "admin_hr_can_delete_company_logo"
  on storage.objects for delete
  using (
    bucket_id = 'company-logos'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_company_logos"
  on storage.objects for all
  using (bucket_id = 'company-logos' and public.is_super_admin())
  with check (bucket_id = 'company-logos' and public.is_super_admin());
