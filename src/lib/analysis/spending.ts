import Decimal from "decimal.js";
import type { Transaction, TransactionCategory } from "@/generated/prisma";
import { sumDecimals } from "@/lib/money";
import { CATEGORY_LABELS } from "@/lib/constants";

export interface SpendingAnalysis {
  totalSpend: Decimal;
  averageMonthlySpend: Decimal;
  byCategory: { category: TransactionCategory; label: string; amount: Decimal }[];
  byMonth: { month: string; amount: Decimal }[];
  byMerchant: { merchant: string; amount: Decimal }[];
  largestTransactions: Transaction[];
}

/**
 * Function 7 — spending patterns from purchase transactions only: payments,
 * refunds and credits are excluded, since those are money coming back, not
 * spend.
 */
export function computeSpendingAnalysis(transactions: Transaction[]): SpendingAnalysis {
  const purchases = transactions.filter((t) => t.direction === "DEBIT" && t.category !== "PAYMENTS_AND_REFUNDS");

  const byCategoryMap = new Map<TransactionCategory, Decimal>();
  const byMonthMap = new Map<string, Decimal>();
  const byMerchantMap = new Map<string, Decimal>();

  for (const t of purchases) {
    byCategoryMap.set(t.category, (byCategoryMap.get(t.category) ?? new Decimal(0)).plus(t.amount));

    const monthKey = t.transactionDate
      ? `${t.transactionDate.getUTCFullYear()}-${String(t.transactionDate.getUTCMonth() + 1).padStart(2, "0")}`
      : "unknown";
    byMonthMap.set(monthKey, (byMonthMap.get(monthKey) ?? new Decimal(0)).plus(t.amount));

    const merchantKey = (t.merchant ?? t.description).trim();
    byMerchantMap.set(merchantKey, (byMerchantMap.get(merchantKey) ?? new Decimal(0)).plus(t.amount));
  }

  const months = Array.from(byMonthMap.keys()).filter((k) => k !== "unknown");
  const totalSpend = sumDecimals(purchases.map((t) => t.amount));
  const averageMonthlySpend = months.length > 0 ? totalSpend.dividedBy(months.length) : totalSpend;

  return {
    totalSpend,
    averageMonthlySpend,
    byCategory: Array.from(byCategoryMap, ([category, amount]) => ({ category, label: CATEGORY_LABELS[category], amount })).sort(
      (a, b) => b.amount.comparedTo(a.amount),
    ),
    byMonth: Array.from(byMonthMap, ([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month)),
    byMerchant: Array.from(byMerchantMap, ([merchant, amount]) => ({ merchant, amount }))
      .sort((a, b) => b.amount.comparedTo(a.amount))
      .slice(0, 10),
    largestTransactions: [...purchases].sort((a, b) => b.amount.comparedTo(a.amount)).slice(0, 10),
  };
}
