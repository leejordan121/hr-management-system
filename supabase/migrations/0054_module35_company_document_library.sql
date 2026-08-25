-- ============================================================================
-- Module 35: Company Documents
-- "Central company document storage" for organization-level documents that
-- don't belong to any one employee -- legal filings, HR policy documents,
-- finance records, vendor contracts, insurance, business licenses,
-- certificates. Genuinely distinct from the existing /company/documents
-- page, which is actually Module 6 (Employee Documents) surfaced as an
-- admin-wide search across every employee's personal file -- that page
-- reads employee_documents, a per-employee table, and its own "Company
-- Documents" nav label/route are both already taken. This module gets a
-- fresh table (company_documents -- unclaimed at the DB level) and a
-- distinctly-named route/nav entry ("Document Library") to avoid
-- collision, same resolution as Module 34 needing "company_property"
-- since "company_assets" was already Module 21's.
--
-- Reuses the existing public.document_visibility enum (hr_only /
-- employee_visible) from Module 6 rather than redefining an identical
-- type -- "Permissions should control who can access each document" is
-- the exact same requirement, just for a company-level document instead
-- of a per-employee one.
-- ============================================================================

create type public.company_document_category as enum (
  'legal', 'hr', 'finance', 'policies', 'contracts', 'insurance', 'licenses', 'certificates', 'other'
);

create table public.company_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  uploaded_by uuid references public.profiles (id) on delete set null,
  name text not null,
  category public.company_document_category not null default 'other',
  file_path text,
  issued_date date,
  expiry_date date,
  issuing_authority text,
  visibility public.document_visibility not null default 'hr_only',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index company_documents_company_id_idx on public.company_documents (company_id);
create index company_documents_expiry_date_idx on public.company_documents (expiry_date);

create trigger set_updated_at before update on public.company_documents
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS -- same shape as employee_documents (0005): admin/hr full access,
-- employees can view only documents explicitly marked employee_visible.
-- ----------------------------------------------------------------------------
alter table public.company_documents enable row level security;

create policy "super_admin_full_access_company_documents"
  on public.company_documents for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_company_documents"
  on public.company_documents for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "members_view_visible_company_documents"
  on public.company_documents for select
  using (company_id = public.current_company_id() and visibility = 'employee_visible');

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<document_id>/<file>
-- -- a single shared bucket, not per-employee, same convention as
-- policy-attachments (company_policies, 0038).
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('company-document-library', 'company-document-library', false)
on conflict (id) do nothing;

create policy "admin_hr_can_manage_company_document_library_storage"
  on storage.objects for all
  using (
    bucket_id = 'company-document-library'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'company-document-library'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "employees_can_read_visible_company_document_library_files"
  on storage.objects for select
  using (
    bucket_id = 'company-document-library'
    and exists (
      select 1 from public.company_documents
      where file_path = storage.objects.name
        and visibility = 'employee_visible'
    )
  );

create policy "super_admin_full_access_company_document_library_storage"
  on storage.objects for all
  using (bucket_id = 'company-document-library' and public.is_super_admin())
  with check (bucket_id = 'company-document-library' and public.is_super_admin());
