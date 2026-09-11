-- Lets HR/admin configure a payroll cutoff day per company, instead of
-- every pay run always being a plain calendar month. Null (the default)
-- keeps every existing company's behavior exactly as it's always been --
-- 1st through the last day of the month. Setting it to e.g. 7 means "our
-- month" runs 8th-of-last-month through 7th-of-this-month; the app resolves
-- the actual [start, end] dates from this (see resolvePayPeriodBounds in
-- src/lib/payroll/calculate.ts).
alter table public.companies
  add column payroll_cutoff_day integer;

alter table public.companies
  add constraint companies_payroll_cutoff_day_range
  check (payroll_cutoff_day is null or (payroll_cutoff_day between 1 and 31));
