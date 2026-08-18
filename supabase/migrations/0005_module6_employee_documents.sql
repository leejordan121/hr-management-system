-- ============================================================================
-- Module 6: Employee Documents
-- Secure per-employee document area with expiry tracking. Files live in a
-- private storage bucket (unlike logos/avatars — passports/contracts are
-- sensitive) served via signed URLs generated server-side.
-- ============================================================================

create type public.document_type as enum (
  'employment_contract',
  'id_passport',
  'work_permit',
  'visa',
  'tax_document',
  'certificate',
  'qualification',
  'company_policy',
  'warning_letter',
  'promotion_letter',
  'salary_letter',
  'resignation_document',
  'other'
);

-- hr_only: visible to company_admin/hr only.
-- employee_visible: the employee can also see it themselves (once the
-- employee portal ships in a later module).
create type public.document_visibility as enum (
  'hr_only',
  'employee_visible'
);

create table public.employee_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  uploaded_by uuid references public.profiles (id) on delete set null,
  document_name text not null,
  document_type public.document_type not null default 'other',
  file_path text not null,
  issued_date date,
  expiry_date date,
  issuing_authority text,
  visibility public.document_visibility not null default 'hr_only',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employee_documents_company_id_idx on public.employee_documents (company_id);
create index employee_documents_employee_id_idx on public.employee_documents (employee_id);
create index employee_documents_expiry_date_idx on public.employee_documents (expiry_date);

create trigger set_updated_at before update on public.employee_documents
  for each row execute function public.set_updated_at();

alter table public.employee_documents enable row level security;

create policy "admin_hr_full_access_employee_documents"
  on public.employee_documents for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_can_view_own_visible_documents"
  on public.employee_documents for select
  using (
    employee_id = auth.uid()
    and visibility = 'employee_visible'
  );

create policy "super_admin_full_access_employee_documents"
  on public.employee_documents for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<employee_id>/<file>.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('employee-documents', 'employee-documents', false)
on conflict (id) do nothing;

create policy "admin_hr_can_manage_employee_documents_storage"
  on storage.objects for all
  using (
    bucket_id = 'employee-documents'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'employee-documents'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "employees_can_read_own_visible_document_files"
  on storage.objects for select
  using (
    bucket_id = 'employee-documents'
    and exists (
      select 1 from public.employee_documents
      where file_path = storage.objects.name
        and employee_id = auth.uid()
        and visibility = 'employee_visible'
    )
  );

create policy "super_admin_full_access_employee_documents_storage"
  on storage.objects for all
  using (bucket_id = 'employee-documents' and public.is_super_admin())
  with check (bucket_id = 'employee-documents' and public.is_super_admin());
