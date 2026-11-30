import { getCurrentUser } from "@/lib/auth/current-user";
import { listBankLoans, listFixedDeposits } from "@/lib/data/loans";
import { computeLoanEndDate } from "@/lib/analysis/loan-end-date";
import { LoansAndDepositsClient, type LoanRow, type DepositRow } from "@/components/loans/loans-client";

export default async function LoansPage() {
  const { id: userId } = await getCurrentUser();

  const [loans, deposits] = await Promise.all([listBankLoans(userId), listFixedDeposits(userId)]);

  const loanRows: LoanRow[] = loans.map((l) => {
    const endDate = computeLoanEndDate(l.remainingAmount, l.monthlyInstallment);
    return {
      id: l.id,
      bankName: l.bankName,
      loanType: l.loanType,
      originalAmount: l.originalAmount.toString(),
      remainingAmount: l.remainingAmount.toString(),
      monthlyInstallment: l.monthlyInstallment.toString(),
      interestRate: l.interestRate?.toString() ?? null,
      endDate: endDate ? endDate.toISOString() : null,
    };
  });

  const depositRows: DepositRow[] = deposits.map((d) => ({
    id: d.id,
    bankName: d.bankName,
    amount: d.amount.toString(),
    interestRate: d.interestRate.toString(),
    renewDate: d.renewDate.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Loans & Deposits</h1>
        <p className="text-muted-foreground">Bank loans and fixed deposits, tracked alongside your credit cards.</p>
      </div>
      <LoansAndDepositsClient loans={loanRows} deposits={depositRows} currency="LKR" />
    </div>
  );
}
