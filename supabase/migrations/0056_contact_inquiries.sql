-- ============================================================================
-- Contact inquiries from the public marketing site (/contact). Not part of
-- the 45-module spec -- a real, working "Talk to sales" / "Request a demo"
-- form, matching the same "build it for real, not a decorative mailto"
-- standard the /signup flow was held to.
-- ============================================================================

create table public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  work_email text not null,
  company_name text,
  message text not null,
  is_reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create index contact_inquiries_created_at_idx on public.contact_inquiries (created_at desc);

alter table public.contact_inquiries enable row level security;

-- Anyone -- including an unauthenticated site visitor -- can submit an
-- inquiry. Nobody but a super_admin can read one back: this is the
-- platform's own sales pipeline, not scoped to any one company.
create policy "anyone_can_submit_contact_inquiry"
  on public.contact_inquiries for insert
  with check (true);

create policy "super_admin_manages_contact_inquiries"
  on public.contact_inquiries for all
  using (public.is_super_admin())
  with check (public.is_super_admin());
