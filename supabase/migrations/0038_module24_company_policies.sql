-- ============================================================================
-- Module 24: Company Policies
-- HR publishes company-wide policies (Handbook, Attendance, IT, etc.) and
-- tracks who has acknowledged each one, at which version. Distinct from
-- employee_documents' 'company_policy' document_type (Module 6) -- that's
-- a per-employee personal document folder entry, not a shared, versioned
-- policy tracked against the whole roster.
--
-- version auto-increments (in the app layer, see updatePolicy) whenever
-- an already-published policy's body/attachment changes, so an employee
-- who acknowledged v1 shows as needing re-acknowledgment once v2 ships --
-- without ever touching their original v1 acknowledgment row.
-- policy_acknowledgments.policy_id uses "on delete restrict" (the
-- Module 18/21 lesson): a policy with acknowledgment history can never
-- be hard-deleted, only archived.
--
-- RLS is deliberately structured to avoid the recursion class hit in
-- Module 21: employees see published policies directly by company_id,
-- with no dependency on policy_acknowledgments at all. Only
-- policy_acknowledgments' policies look outward at company_policies (one
-- direction), so there's no cycle.
-- ============================================================================

create type public.policy_status as enum ('draft', 'published', 'archived');

create table public.company_policies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null,
  category text,
  body text,
  attachment_path text,
  is_mandatory boolean not null default true,
  version integer not null default 1,
  status public.policy_status not null default 'draft',
  published_at timestamptz,
  published_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (body is not null or attachment_path is not null)
);

create index company_policies_company_id_idx on public.company_policies (company_id);

create table public.policy_acknowledgments (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.company_policies (id) on delete restrict,
  employee_id uuid not null references public.profiles (id) on delete cascade,
  version integer not null,
  acknowledged_at timestamptz not null default now(),
  unique (policy_id, employee_id, version)
);

create index policy_acknowledgments_policy_id_idx on public.policy_acknowledgments (policy_id);
create index policy_acknowledgments_employee_id_idx on public.policy_acknowledgments (employee_id);

create trigger set_updated_at before update on public.company_policies
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.company_policies enable row level security;
alter table public.policy_acknowledgments enable row level security;

-- company_policies -----------------------------------------------------------
create policy "super_admin_full_access_company_policies"
  on public.company_policies for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_company_policies"
  on public.company_policies for all
  using (company_id = public.current_company_id() and public.is_company_admin_or_hr())
  with check (company_id = public.current_company_id() and public.is_company_admin_or_hr());

create policy "employees_view_published_policies"
  on public.company_policies for select
  using (status = 'published' and company_id = public.current_company_id());

-- policy_acknowledgments (scoped via its parent policy's company) ------------
create policy "super_admin_full_access_policy_acknowledgments"
  on public.policy_acknowledgments for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_hr_full_access_policy_acknowledgments"
  on public.policy_acknowledgments for all
  using (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.company_policies cp
      where cp.id = policy_acknowledgments.policy_id
        and cp.company_id = public.current_company_id()
    )
  )
  with check (
    public.is_company_admin_or_hr()
    and exists (
      select 1 from public.company_policies cp
      where cp.id = policy_acknowledgments.policy_id
        and cp.company_id = public.current_company_id()
    )
  );

create policy "employees_view_own_acknowledgments"
  on public.policy_acknowledgments for select
  using (employee_id = auth.uid());

create policy "employees_insert_own_acknowledgment"
  on public.policy_acknowledgments for insert
  with check (
    employee_id = auth.uid()
    and exists (
      select 1 from public.company_policies cp
      where cp.id = policy_acknowledgments.policy_id
        and cp.status = 'published'
        and cp.company_id = public.current_company_id()
    )
  );

-- ----------------------------------------------------------------------------
-- Storage: private bucket, path convention <company_id>/<policy_id>/<file>.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('policy-attachments', 'policy-attachments', false)
on conflict (id) do nothing;

create policy "admin_hr_full_access_policy_attachments_storage"
  on storage.objects for all
  using (
    bucket_id = 'policy-attachments'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  )
  with check (
    bucket_id = 'policy-attachments'
    and (storage.foldername(name))[1] = public.current_company_id()::text
    and public.is_company_admin_or_hr()
  );

create policy "super_admin_full_access_policy_attachments_storage"
  on storage.objects for all
  using (bucket_id = 'policy-attachments' and public.is_super_admin())
  with check (bucket_id = 'policy-attachments' and public.is_super_admin());

create policy "employees_read_own_company_policy_attachments_storage"
  on storage.objects for select
  using (
    bucket_id = 'policy-attachments'
    and (storage.foldername(name))[1] = public.current_company_id()::text
  );
