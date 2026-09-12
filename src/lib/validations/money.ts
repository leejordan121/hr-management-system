import { z } from "zod";

// Matches a `numeric(precision, 2)` column's actual range exactly --
// Postgres rejects anything at or beyond 10^(precision-2) with a raw
// "numeric field overflow" error, which has no way to become a friendly
// message once it reaches the client. Validating the same bound here
// means the user sees a normal rejection instead of a raw database error
// (found live via QA: entering 99999999999999 into an expense amount,
// backed by numeric(10,2), surfaced the bare Postgres error as a toast).
export function moneyAmountSchema(precision: 10 | 12, positiveMessage: string) {
  const maxValue = 10 ** (precision - 2) - 0.01;
  return z.coerce
    .number()
    .positive(positiveMessage)
    .max(maxValue, `Amount can't exceed ${maxValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`);
}

// Same bound as moneyAmountSchema, but for a column that's optional and
// allows 0 (a blank string is valid, unlike a required positive amount).
export function optionalMoneyAmountSchema(precision: 10 | 12) {
  const maxValue = 10 ** (precision - 2) - 0.01;
  return z
    .union([
      z.literal(""),
      z.coerce
        .number()
        .min(0)
        .max(maxValue, `Amount can't exceed ${maxValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`),
    ])
    .optional();
}
