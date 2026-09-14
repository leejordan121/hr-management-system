-- Attendance's employee-self-service RLS policies (0008) compared `date`
-- against Postgres's own `current_date`, which is always UTC on Supabase.
-- The app layer now derives "today" from each company's own timezone
-- (companyToday(), src/lib/company/timezone.ts) to correctly judge
-- lateness/weekday for non-UTC companies -- but that means a company
-- outside UTC would get its own check-in/check-out silently rejected by
-- these policies during the hours where its local calendar date and
-- UTC's disagree, unless the policies agree on the same definition of
-- "today". Redeclare both to derive it from the row's own company's
-- timezone via Postgres's `at time zone`, which matches companyToday()'s
-- Intl-based conversion for any valid IANA zone name.
drop policy if exists "employees_insert_own_attendance" on public.attendance;
drop policy if exists "employees_update_own_today_attendance" on public.attendance;

create policy "employees_insert_own_attendance"
  on public.attendance for insert
  with check (
    employee_id = auth.uid()
    and company_id = public.current_company_id()
    and date = (
      now() at time zone coalesce(
        (select c.timezone from public.companies c where c.id = company_id),
        'UTC'
      )
    )::date
  );

create policy "employees_update_own_today_attendance"
  on public.attendance for update
  using (
    employee_id = auth.uid()
    and date = (
      now() at time zone coalesce(
        (select c.timezone from public.companies c where c.id = company_id),
        'UTC'
      )
    )::date
  )
  with check (
    employee_id = auth.uid()
    and date = (
      now() at time zone coalesce(
        (select c.timezone from public.companies c where c.id = company_id),
        'UTC'
      )
    )::date
  );
