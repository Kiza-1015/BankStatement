import Decimal from "decimal.js";
import type { InstallmentPlan } from "@/generated/prisma";
import { sumDecimals } from "@/lib/money";

export interface InstallmentRow {
  plan: InstallmentPlan;
  progressPercent: number; // 0-100
  remainingLiability: Decimal;
}

export interface InstallmentLiabilitySummary {
  rows: InstallmentRow[];
  totalRemainingLiability: Decimal;
  totalRemainingCount: number;
  earliestCompletion: Date | null;
  latestCompletion: Date | null;
  byMerchant: { merchant: string; remainingLiability: Decimal }[];
}

/** Function 2 (breakdown) + Function 3 (remaining liability) over a set of installment plans. */
export function summarizeInstallments(plans: InstallmentPlan[]): InstallmentLiabilitySummary {
  const rows: InstallmentRow[] = plans.map((plan) => {
    const total = plan.totalPeriodMonths || plan.installmentsPaid + plan.installmentsRemaining;
    const progressPercent = total > 0 ? Math.min(100, Math.round((plan.installmentsPaid / total) * 100)) : 0;
    const remainingLiability = plan.monthlyPayment.times(plan.installmentsRemaining);
    return { plan, progressPercent, remainingLiability };
  });

  const completionDates = plans.map((p) => p.expectedCompletionDate).filter((d): d is Date => d !== null);

  const byMerchantMap = new Map<string, Decimal>();
  for (const row of rows) {
    const key = row.plan.merchant;
    byMerchantMap.set(key, (byMerchantMap.get(key) ?? new Decimal(0)).plus(row.remainingLiability));
  }

  return {
    rows,
    totalRemainingLiability: sumDecimals(rows.map((r) => r.remainingLiability)),
    totalRemainingCount: plans.reduce((acc, p) => acc + p.installmentsRemaining, 0),
    earliestCompletion: completionDates.length ? new Date(Math.min(...completionDates.map((d) => d.getTime()))) : null,
    latestCompletion: completionDates.length ? new Date(Math.max(...completionDates.map((d) => d.getTime()))) : null,
    byMerchant: Array.from(byMerchantMap, ([merchant, remainingLiability]) => ({ merchant, remainingLiability })).sort(
      (a, b) => b.remainingLiability.comparedTo(a.remainingLiability),
    ),
  };
}
