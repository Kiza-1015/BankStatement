import Decimal from "decimal.js";

/**
 * Projects when a loan finishes, counting forward from today at the current
 * monthly installment — not stored, since it moves every time the remaining
 * balance or installment amount changes.
 */
export function computeLoanEndDate(remainingAmount: Decimal.Value, monthlyInstallment: Decimal.Value): Date | null {
  const remaining = new Decimal(remainingAmount);
  const monthly = new Decimal(monthlyInstallment);
  if (monthly.lte(0) || remaining.lte(0)) return null;

  const monthsLeft = remaining.dividedBy(monthly).ceil().toNumber();
  const result = new Date();
  result.setMonth(result.getMonth() + monthsLeft);
  return result;
}
