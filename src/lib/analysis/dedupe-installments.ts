import type { InstallmentPayment, InstallmentPlan, Statement } from "@/generated/prisma";

export type PlanWithPayments = InstallmentPlan & { payments: InstallmentPayment[] };

export interface ActiveInstallment {
  plan: PlanWithPayments;
  statementId: string;
  bankName: string | null;
  statementDate: Date | null;
}

type StatementWithPlans = Statement & { installmentPlans: PlanWithPayments[] };

/**
 * The same ongoing installment plan is re-printed on every statement until
 * it finishes. Without explicit account linkage we dedupe by merchant name,
 * keeping only the copy from the most recently dated statement, and drop any
 * plan that has already finished.
 */
export function dedupeActiveInstallments(statements: StatementWithPlans[]): ActiveInstallment[] {
  const sorted = [...statements].sort((a, b) => {
    const da = a.statementDate ?? a.createdAt;
    const db = b.statementDate ?? b.createdAt;
    return db.getTime() - da.getTime();
  });

  const byMerchant = new Map<string, ActiveInstallment>();

  for (const statement of sorted) {
    for (const plan of statement.installmentPlans) {
      const key = plan.merchant.trim().toUpperCase();
      if (byMerchant.has(key)) continue; // a newer statement already supplied this plan
      if (plan.installmentsRemaining <= 0) continue;
      byMerchant.set(key, {
        plan,
        statementId: statement.id,
        bankName: statement.bankNameRaw,
        statementDate: statement.statementDate,
      });
    }
  }

  return Array.from(byMerchant.values());
}
