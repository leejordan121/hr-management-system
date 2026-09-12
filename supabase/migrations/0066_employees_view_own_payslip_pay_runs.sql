-- QA found: /payslips showed every finalized/paid payslip an employee is
-- entitled to see (RLS on payslips already correctly excludes drafts, via
-- employees_view_own_finalized_payslips / pay_run_is_not_draft), but the
-- Period and Status columns were blank on every single row -- the page's
-- query embeds pay_runs(period_start, period_end, status) alongside each
-- payslip, and pay_runs itself has no SELECT policy for a plain employee
-- at all (only admin_hr_select_pay_runs and the super_admin one) -- so
-- that embed silently resolved to null for every row, regardless of the
-- linked run's actual status.
--
-- Fix: grant an employee SELECT on a pay_runs row only when it's not a
-- draft AND they actually have a payslip in it -- mirrors exactly what
-- employees_view_own_finalized_payslips already grants at the payslips
-- level, just extended symmetrically so the embedded join in the same
-- query can actually resolve instead of coming back empty.
create policy "employees_view_own_payslip_pay_runs"
  on public.pay_runs for select
  using (
    public.pay_run_is_not_draft(id)
    and exists (
      select 1 from public.payslips p
      where p.pay_run_id = pay_runs.id and p.employee_id = auth.uid()
    )
  );
