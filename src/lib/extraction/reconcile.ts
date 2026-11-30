import Decimal from "decimal.js";
import type { ExtractedSummary, ReconciliationResult } from "@/types/extraction";

const EPSILON = new Decimal("1.00");

/** Opening Balance + Debits - Credits = Closing Balance, within rounding tolerance. */
export function reconcileSummary(summary: ExtractedSummary): ReconciliationResult {
  const { openingBalance, totalDebits, totalCredits, closingBalance } = summary;

  if (!openingBalance || !totalDebits || !totalCredits || !closingBalance) {
    return { checked: false, reconciles: null, note: "Not enough extracted figures to reconcile." };
  }

  const expected = new Decimal(openingBalance).plus(totalDebits).minus(totalCredits);
  const actual = new Decimal(closingBalance);
  const diff = expected.minus(actual).abs();

  if (diff.lte(EPSILON)) {
    return { checked: true, reconciles: true, note: null };
  }

  return {
    checked: true,
    reconciles: false,
    note: `Opening + Debits - Credits (${expected.toFixed(2)}) does not match the Closing Balance (${actual.toFixed(2)}); difference of ${diff.toFixed(2)}.`,
  };
}
