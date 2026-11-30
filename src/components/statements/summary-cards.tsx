import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/money";
import type { MonthlySummary } from "@/lib/analysis/monthly-summary";

function SummaryCard({ label, value, tone }: { label: string; value: string; tone?: "debit" | "credit" | "neutral" }) {
  const toneClass =
    tone === "debit" ? "text-rose-600 dark:text-rose-400" : tone === "credit" ? "text-emerald-600 dark:text-emerald-400" : "";
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className={`text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

export function MonthlySummaryCards({ summary, currency }: { summary: MonthlySummary; currency: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <SummaryCard
        label="Monthly Installment Commitment"
        value={formatCurrency(summary.totalMonthlyInstallmentCommitment, currency)}
        tone="debit"
      />
      <SummaryCard label="Regular Purchases" value={formatCurrency(summary.totalRegularPurchases, currency)} tone="debit" />
      <SummaryCard label="Fees & Additional Charges" value={formatCurrency(summary.totalFeesAndCharges, currency)} tone="debit" />
      <SummaryCard label="Payments Received" value={formatCurrency(summary.paymentsReceived, currency)} tone="credit" />
      <SummaryCard label="Total Debits" value={formatCurrency(summary.totalDebits, currency)} tone="debit" />
      <SummaryCard label="Total Credits" value={formatCurrency(summary.totalCredits, currency)} tone="credit" />
      <SummaryCard label="Outstanding / Clearing Balance" value={formatCurrency(summary.outstandingBalance, currency)} />
      <SummaryCard label="Minimum Payment Due" value={formatCurrency(summary.minimumPaymentDue, currency)} />
      <SummaryCard label="Total Amount Payable" value={formatCurrency(summary.totalAmountPayable, currency)} />
    </div>
  );
}
