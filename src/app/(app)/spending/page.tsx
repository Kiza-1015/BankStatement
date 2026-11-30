import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listAllTransactionsForUser } from "@/lib/data/statements";
import { computeSpendingAnalysis } from "@/lib/analysis/spending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/money";
import { SpendingCharts } from "./spending-charts";

export default async function SpendingAnalysisPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const transactions = await listAllTransactionsForUser(data.user.id);
  const currency = transactions[0]?.statement.currency ?? "LKR";

  if (transactions.length === 0) {
    return (
      <div className="py-16 text-center text-muted-foreground">
        No verified transactions yet — upload and verify a statement to see your spending analysis.
      </div>
    );
  }

  const analysis = computeSpendingAnalysis(transactions);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Spending Analysis</h1>
        <p className="text-muted-foreground">Patterns across all your verified statements. Payments and refunds are excluded.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Spend</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{formatCurrency(analysis.totalSpend, currency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average Monthly Spend</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{formatCurrency(analysis.averageMonthlySpend, currency)}</p>
          </CardContent>
        </Card>
      </div>

      <SpendingCharts
        currency={currency}
        byCategory={analysis.byCategory.map((c) => ({ label: c.label, amount: c.amount.toNumber() }))}
        byMonth={analysis.byMonth.map((m) => ({ month: m.month, amount: m.amount.toNumber() }))}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Merchants</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {analysis.byMerchant.map((m) => (
              <div key={m.merchant} className="flex items-center justify-between text-sm">
                <span className="truncate">{m.merchant}</span>
                <span className="font-medium tabular-nums">{formatCurrency(m.amount, currency)}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Largest Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analysis.largestTransactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="max-w-56 truncate">{t.description}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(t.amount, currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
