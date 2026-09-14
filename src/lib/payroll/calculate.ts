import { countBusinessDays } from "@/lib/leave/business-days";
import type { SalaryCalculationType, SalaryComponentType } from "@/lib/types/payroll";

export type PayslipComponentInput = {
  component_id: string;
  component_name: string;
  component_type: SalaryComponentType;
  calculation_type: SalaryCalculationType;
  value: number;
};

export type UnpaidLeaveRange = { start_date: string; end_date: string };

// One employee's basic salary was constant across [start, end] -- a pay
// period normally has exactly one of these, but a mid-period raise (or a
// joining date that clips the start of employment) splits it into more
// than one, each still governed by whichever salary_structures row was
// effective for that slice. `basicSalary`/`earningComponents` are the
// *nominal monthly* rate -- each span's actual contribution is prorated by
// its share of the whole period's working days, not paid in full.
export type RatePeriod = {
  start: string;
  end: string;
  basicSalary: number;
  earningComponents: PayslipComponentInput[];
};

export type CalculatePayslipInput = {
  periodStart: string;
  periodEnd: string;
  ratePeriods: RatePeriod[];
  // Deductions are charged once for the whole pay period, not once per
  // rate period or prorated -- a fixed insurance premium or loan
  // installment is a flat monthly obligation. Percent-of-basic deductions
  // are computed against the last rate period's basic.
  deductionComponents: PayslipComponentInput[];
  // Employee's effective shift working-days array (0=Sun..6=Sat).
  workingDays: number[];
  // Paid-holiday dates within the period, for this employee's scope.
  holidayDates: Set<string>;
  // Approved leave_requests date ranges whose leave_type.is_paid = false.
  unpaidLeaveRanges: UnpaidLeaveRange[];
  // Flat deductions with no backing salary_components row, charged once
  // for the whole period like deductionComponents -- loan repayment
  // installments (Module 14) and attendance-policy late/half-day
  // deductions (Module B). `ref` carries the source row's id
  // (loan_installments.id) through to the resulting item unchanged, so the
  // caller can trace which installment a persisted payslip_item came from;
  // it's null for a late deduction, which has no such row to point at (and
  // must stay null so lockInLoanDeductions's `where loan_installment_id is
  // not null` query never mistakes it for a loan repayment).
  extraDeductions?: { label: string; amount: number; ref: string | null }[];
};

export type PayslipItemResult = {
  component_id: string | null;
  component_name: string;
  component_type: SalaryComponentType;
  amount: number;
  loan_installment_id: string | null;
};

export type CalculatePayslipResult = {
  basicSalary: number;
  workingDays: number;
  paidDays: number;
  unpaidLeaveDays: number;
  items: PayslipItemResult[];
  grossEarnings: number;
  totalDeductions: number;
  netPay: number;
};

function roundTo(n: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

// A plain "YYYY-MM-DD" calendar date has no timezone of its own. Parsing it
// as UTC midnight (the "Z") and always reading/advancing via the
// getUTC*/setUTCDate variants means the result never depends on the
// server's local timezone -- mixing a local-time parse with UTC-based
// getDay()/toISOString() would silently shift every date by one day
// whenever the process isn't running in UTC.
function parseIsoDateUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

function addDays(dateStr: string, delta: number): string {
  const date = parseIsoDateUtc(dateStr);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

// Every date in [startDate, endDate] whose weekday is in workingDaySet and
// isn't a holiday -- the same rule countBusinessDays counts, but as an
// enumerable set so the global unpaid-leave date set (deduped across
// overlapping leave requests) can be intersected against each rate span.
function businessDaysSet(
  startDate: string,
  endDate: string,
  workingDaySet: Set<number>,
  holidayDates: Set<string>,
): Set<string> {
  const dates = new Set<string>();
  const start = parseIsoDateUtc(startDate);
  const end = parseIsoDateUtc(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return dates;
  const cursor = new Date(start);
  while (cursor <= end) {
    const iso = cursor.toISOString().slice(0, 10);
    if (workingDaySet.has(cursor.getUTCDay()) && !holidayDates.has(iso)) dates.add(iso);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

// Pure arithmetic -- no Supabase access. The caller resolves the employee's
// shift, holidays, rate-period history, and unpaid leave requests, then
// calls this. Returns null when the period has no working days at all, or
// the employee had zero working days actually on payroll within it
// (nothing to divide/pay against either way).
//
// Every displayed amount (line items, gross, deductions, net) is built by
// summing already-2dp-rounded pieces rather than rounding a precise running
// total once at the end -- so "do the math by hand from the line items"
// always reconciles to the penny with what's displayed, instead of
// differing by a cent or two from independent rounding.
export function calculatePayslip(input: CalculatePayslipInput): CalculatePayslipResult | null {
  const workingDaySet = new Set(input.workingDays);

  // The whole period's nominal working-day count -- every span's share of
  // a full month's pay is this employee's basic/components prorated by
  // (that span's working days / this total), so a mid-period raise or a
  // late joining date doesn't pay a full month's rate for a partial span.
  const totalWorkingDays = countBusinessDays(
    input.periodStart,
    input.periodEnd,
    input.holidayDates,
    input.workingDays,
  );
  if (totalWorkingDays === 0 || input.ratePeriods.length === 0) return null;

  // Global unpaid-leave date set, deduped across overlapping leave
  // requests (nothing stops two approved requests from overlapping at the
  // DB level) -- computed once, then intersected per rate span below.
  const unpaidDates = new Set<string>();
  for (const range of input.unpaidLeaveRanges) {
    const clippedStart = range.start_date > input.periodStart ? range.start_date : input.periodStart;
    const clippedEnd = range.end_date < input.periodEnd ? range.end_date : input.periodEnd;
    for (const date of businessDaysSet(clippedStart, clippedEnd, workingDaySet, input.holidayDates)) {
      unpaidDates.add(date);
    }
  }

  const items: PayslipItemResult[] = [];
  let spanWorkingDaysSum = 0;
  let unpaidDaysSum = 0;
  let grossEarningsSum = 0;
  let lossOfPaySum = 0;
  const multiPeriod = input.ratePeriods.length > 1;
  const labelSuffix = (period: RatePeriod) => (multiPeriod ? ` (from ${period.start})` : "");

  for (const period of input.ratePeriods) {
    const spanDates = businessDaysSet(period.start, period.end, workingDaySet, input.holidayDates);
    const spanWorkingDays = spanDates.size;
    if (spanWorkingDays === 0) continue;

    const shareOfPeriod = spanWorkingDays / totalWorkingDays;

    // Nominal (un-prorated) monthly earnings, used only as the basis for
    // the daily rate below -- the actual amounts credited for this span
    // are the prorated, individually-rounded ones pushed into `items`.
    let nominalEarnings = period.basicSalary;
    const proratedBasic = roundTo(period.basicSalary * shareOfPeriod, 2);
    if (multiPeriod) {
      items.push({
        component_id: null,
        component_name: `Basic salary${labelSuffix(period)}`,
        component_type: "earning",
        amount: proratedBasic,
        loan_installment_id: null,
      });
    }
    let spanEarningsRounded = proratedBasic;

    for (const component of period.earningComponents) {
      const nominalAmount =
        component.calculation_type === "fixed"
          ? component.value
          : roundTo((component.value / 100) * period.basicSalary, 2);
      const proratedAmount = roundTo(nominalAmount * shareOfPeriod, 2);
      items.push({
        component_id: component.component_id,
        component_name: `${component.component_name}${labelSuffix(period)}`,
        component_type: "earning",
        amount: proratedAmount,
        loan_installment_id: null,
      });
      nominalEarnings += nominalAmount;
      spanEarningsRounded += proratedAmount;
    }

    let unpaidDaysInSpan = 0;
    for (const date of spanDates) {
      if (unpaidDates.has(date)) unpaidDaysInSpan++;
    }

    const dailyRate = nominalEarnings / totalWorkingDays;
    const lossOfPayForSpan = roundTo(dailyRate * unpaidDaysInSpan, 2);

    spanWorkingDaysSum += spanWorkingDays;
    unpaidDaysSum += unpaidDaysInSpan;
    grossEarningsSum += spanEarningsRounded;
    lossOfPaySum += lossOfPayForSpan;
  }

  if (spanWorkingDaysSum === 0) return null;

  const lastPeriod = input.ratePeriods[input.ratePeriods.length - 1];
  let deductionsTotal = 0;
  for (const component of input.deductionComponents) {
    const amount =
      component.calculation_type === "fixed"
        ? component.value
        : roundTo((component.value / 100) * lastPeriod.basicSalary, 2);
    items.push({
      component_id: component.component_id,
      component_name: component.component_name,
      component_type: "deduction",
      amount,
      loan_installment_id: null,
    });
    deductionsTotal += amount;
  }

  const lossOfPay = roundTo(lossOfPaySum, 2);
  if (lossOfPay > 0) {
    items.push({
      component_id: null,
      component_name: "Loss of Pay",
      component_type: "deduction",
      amount: lossOfPay,
      loan_installment_id: null,
    });
    deductionsTotal += lossOfPay;
  }

  for (const extra of input.extraDeductions ?? []) {
    const amount = roundTo(extra.amount, 2);
    items.push({
      component_id: null,
      component_name: extra.label,
      component_type: "deduction",
      amount,
      loan_installment_id: extra.ref,
    });
    deductionsTotal += amount;
  }

  const grossEarnings = roundTo(grossEarningsSum, 2);
  const totalDeductions = roundTo(deductionsTotal, 2);

  return {
    basicSalary: lastPeriod.basicSalary,
    workingDays: totalWorkingDays,
    paidDays: roundTo(spanWorkingDaysSum - unpaidDaysSum, 1),
    unpaidLeaveDays: roundTo(unpaidDaysSum, 1),
    items,
    grossEarnings,
    totalDeductions,
    netPay: roundTo(grossEarnings - totalDeductions, 2),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

// Resolves a pay run's actual [start, end] date range for a given
// "(year, month)" selection, honoring the company's payroll cutoff day if
// one is set (companies.payroll_cutoff_day). `cutoffDay` null means
// calendar-month billing -- the period is simply the 1st through the last
// day of the selected month, exactly as this app has always worked, and
// every existing company keeps this behavior with no migration needed.
//
// When cutoffDay is set (e.g. 7), the selected (year, month) is treated as
// "the month this period ends in" -- period end is the cutoff day of that
// month (clamped to the month's actual last day, e.g. a cutoff of 31 lands
// on Feb 28/29), and period start is the very next day after the
// *previous* period's end, so consecutive periods always tile the
// calendar with no gap or overlap regardless of month length.
export function resolvePayPeriodBounds(
  year: number,
  month: number,
  cutoffDay: number | null,
): { start: string; end: string } {
  if (cutoffDay == null) {
    const lastDay = daysInMonth(year, month);
    return { start: `${year}-${pad2(month)}-01`, end: `${year}-${pad2(month)}-${pad2(lastDay)}` };
  }

  const endDay = Math.min(cutoffDay, daysInMonth(year, month));
  const end = `${year}-${pad2(month)}-${pad2(endDay)}`;

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevEndDay = Math.min(cutoffDay, daysInMonth(prevYear, prevMonth));
  const prevEnd = `${prevYear}-${pad2(prevMonth)}-${pad2(prevEndDay)}`;

  return { start: addDays(prevEnd, 1), end };
}

export { addDays };
