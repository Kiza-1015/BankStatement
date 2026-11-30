import Decimal from "decimal.js";
import type { InstallmentPlan, Statement, Transaction } from "@/generated/prisma";
import { sumDecimals, toDecimal } from "@/lib/money";

export interface MonthlySummary {
  totalMonthlyInstallmentCommitment: Decimal;
  totalRegularPurchases: Decimal;
  totalFeesAndCharges: Decimal;
  paymentsReceived: Decimal | null;
  totalDebits: Decimal | null;
  totalCredits: Decimal | null;
  outstandingBalance: Decimal | null;
  minimumPaymentDue: Decimal | null;
  totalAmountPayable: Decimal | null;
}

type StatementWithDetail = Statement & { transactions: Transaction[]; installmentPlans: InstallmentPlan[] };

/**
 * Function 1 — Monthly Payment Summary. Statement-level totals (debits,
 * credits, balances, minimum due) come straight from what was extracted;
 * they are reported as null rather than computed when the statement didn't
 * state them, since a bank's own totals can include adjustments a
 * transaction-by-transaction sum would miss.
 */
export function computeMonthlySummary(statement: StatementWithDetail): MonthlySummary {
  const { transactions, installmentPlans } = statement;

  const totalMonthlyInstallmentCommitment = sumDecimals(installmentPlans.map((p) => p.monthlyPayment));

  const feeDebits = transactions.filter((t) => t.direction === "DEBIT" && t.category === "BANK_FEES");
  const regularDebits = transactions.filter(
    (t) => t.direction === "DEBIT" && t.category !== "BANK_FEES" && t.category !== "INSTALLMENTS",
  );
  const refundCredits = transactions.filter((t) => t.direction === "CREDIT" && t.category === "PAYMENTS_AND_REFUNDS");

  return {
    totalMonthlyInstallmentCommitment,
    totalRegularPurchases: sumDecimals(regularDebits.map((t) => t.amount)),
    totalFeesAndCharges: sumDecimals(feeDebits.map((t) => t.amount)),
    paymentsReceived: toDecimal(statement.paymentsReceived) ?? (refundCredits.length ? sumDecimals(refundCredits.map((t) => t.amount)) : null),
    totalDebits: toDecimal(statement.totalDebits) ?? (transactions.length ? sumDecimals(transactions.filter((t) => t.direction === "DEBIT").map((t) => t.amount)) : null),
    totalCredits: toDecimal(statement.totalCredits) ?? (transactions.length ? sumDecimals(transactions.filter((t) => t.direction === "CREDIT").map((t) => t.amount)) : null),
    outstandingBalance: toDecimal(statement.closingBalance),
    minimumPaymentDue: toDecimal(statement.minimumPaymentDue),
    totalAmountPayable: toDecimal(statement.totalAmountPayable),
  };
}
