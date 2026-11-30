import { getCurrentUser } from "@/lib/auth/current-user";
import { listVerifiedStatementsWithInstallments } from "@/lib/data/statements";
import { dedupeActiveInstallments } from "@/lib/analysis/dedupe-installments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { MarkInstallmentPaidButton } from "@/components/installments/mark-paid-button";
import { formatCurrency, sumDecimals } from "@/lib/money";

export default async function InstallmentTrackerPage() {
  const { id: userId } = await getCurrentUser();

  const statements = await listVerifiedStatementsWithInstallments(userId);
  const currency = statements[0]?.currency ?? "LKR";
  const active = dedupeActiveInstallments(statements);

  const totalRemainingLiability = sumDecimals(active.map((a) => a.plan.monthlyPayment.times(a.plan.installmentsRemaining)));
  const totalMonthlyCommitment = sumDecimals(active.map((a) => a.plan.monthlyPayment));

  const byMerchant = new Map<string, ReturnType<typeof sumDecimals>>();
  for (const a of active) {
    const key = a.plan.merchant;
    const liability = a.plan.monthlyPayment.times(a.plan.installmentsRemaining);
    byMerchant.set(key, (byMerchant.get(key) ?? sumDecimals([])).plus(liability));
  }

  const completions = active.map((a) => a.plan.expectedCompletionDate).filter((d): d is Date => d !== null);
  const earliest = completions.length ? new Date(Math.min(...completions.map((d) => d.getTime()))) : null;
  const latest = completions.length ? new Date(Math.max(...completions.map((d) => d.getTime()))) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Installment Tracker</h1>
        <p className="text-muted-foreground">
          Every active installment plan across your verified statements, deduplicated by merchant.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Remaining Liability</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
              {formatCurrency(totalRemainingLiability, currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Monthly Commitment</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold tabular-nums">{formatCurrency(totalMonthlyCommitment, currency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Earliest Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{earliest ? earliest.toLocaleDateString("en-LK", { year: "numeric", month: "short" }) : "—"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Latest Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{latest ? latest.toLocaleDateString("en-LK", { year: "numeric", month: "short" }) : "—"}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All active plans</CardTitle>
        </CardHeader>
        <CardContent>
          {active.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No active installment plans found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Merchant</TableHead>
                  <TableHead>From statement</TableHead>
                  <TableHead className="text-right">Monthly Payment</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead className="text-right">Remaining Liability</TableHead>
                  <TableHead className="text-right">Expected Completion</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {active.map(({ plan, bankName }) => {
                  const total = plan.totalPeriodMonths || plan.installmentsPaid + plan.installmentsRemaining;
                  const progress = total > 0 ? Math.min(100, Math.round((plan.installmentsPaid / total) * 100)) : 0;
                  const lastPaid = plan.payments[0]?.paidDate ?? null;
                  return (
                    <TableRow key={plan.id}>
                      <TableCell className="font-medium">
                        {plan.merchant}
                        {lastPaid ? (
                          <div className="text-xs font-normal text-muted-foreground">
                            Last paid {lastPaid.toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" })}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{bankName ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(plan.monthlyPayment, currency)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={progress} className="h-2 w-24" />
                          <span className="whitespace-nowrap text-xs text-muted-foreground">
                            {plan.installmentsPaid}/{total}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatCurrency(plan.monthlyPayment.times(plan.installmentsRemaining), currency)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {plan.expectedCompletionDate
                          ? plan.expectedCompletionDate.toLocaleDateString("en-LK", { year: "numeric", month: "short" })
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <MarkInstallmentPaidButton
                          installmentId={plan.id}
                          merchant={plan.merchant}
                          defaultAmount={plan.monthlyPayment.toString()}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {byMerchant.size > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Liability per merchant</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Array.from(byMerchant, ([merchant, amount]) => ({ merchant, amount }))
              .sort((a, b) => b.amount.comparedTo(a.amount))
              .map((row) => (
                <div key={row.merchant} className="flex items-center justify-between text-sm">
                  <span>{row.merchant}</span>
                  <span className="font-medium tabular-nums">{formatCurrency(row.amount, currency)}</span>
                </div>
              ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
