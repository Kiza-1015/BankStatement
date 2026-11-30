import Decimal from "decimal.js";
import type { ActiveInstallment } from "./dedupe-installments";

export interface Recommendation {
  kind: "fact" | "suggestion";
  title: string;
  detail: string;
}

/**
 * Function 9 — practical, rule-based observations from the installment
 * data we actually have. Deliberately avoids any claim about early
 * settlement savings, since that depends on bank-specific rules this
 * system doesn't know.
 */
export function buildRecommendations(activeInstallments: ActiveInstallment[], currency: string, formatCurrency: (v: Decimal, c: string) => string): Recommendation[] {
  const recs: Recommendation[] = [];
  if (activeInstallments.length === 0) return recs;

  const byCommitment = [...activeInstallments].sort((a, b) => b.plan.monthlyPayment.comparedTo(a.plan.monthlyPayment));
  const largest = byCommitment[0];
  recs.push({
    kind: "fact",
    title: `${largest.plan.merchant} is your largest monthly commitment`,
    detail: `${formatCurrency(largest.plan.monthlyPayment, currency)}/month, with ${largest.plan.installmentsRemaining} payment(s) left.`,
  });

  const nearingCompletion = [...activeInstallments]
    .filter((a) => a.plan.installmentsRemaining <= 2)
    .sort((a, b) => a.plan.installmentsRemaining - b.plan.installmentsRemaining);
  for (const a of nearingCompletion.slice(0, 3)) {
    recs.push({
      kind: "fact",
      title: `${a.plan.merchant} finishes in ${a.plan.installmentsRemaining} payment(s)`,
      detail: `Once it ends, ${formatCurrency(a.plan.monthlyPayment, currency)}/month will be freed up in your budget.`,
    });
  }

  const totalCommitment = activeInstallments.reduce((acc, a) => acc.plus(a.plan.monthlyPayment), new Decimal(0));
  if (activeInstallments.length >= 3) {
    recs.push({
      kind: "suggestion",
      title: "Consider pausing new installment purchases",
      detail: `You're currently committed to ${formatCurrency(totalCommitment, currency)}/month across ${activeInstallments.length} active plans. Adding another increases that fixed commitment regardless of income changes.`,
    });
  }

  return recs;
}

export const RECOMMENDATIONS_DISCLAIMER =
  "These observations are generated from your extracted statement data using simple rules. They are informational only, not professional financial advice, and do not account for bank-specific early-settlement charges or terms.";
