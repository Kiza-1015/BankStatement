import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listStatements, listVerifiedStatementsWithInstallments, getLatestVerifiedStatement } from "@/lib/data/statements";
import { dedupeActiveInstallments } from "@/lib/analysis/dedupe-installments";
import { summarizeInstallments } from "@/lib/analysis/installments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, sumDecimals } from "@/lib/money";
import { Upload, ArrowRight } from "lucide-react";

function Stat({ label, value, tone }: { label: string; value: string; tone?: "debit" | "credit" }) {
  const toneClass = tone === "debit" ? "text-rose-600 dark:text-rose-400" : tone === "credit" ? "text-emerald-600 dark:text-emerald-400" : "";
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

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const userId = data.user.id;

  const [recentStatements, verifiedStatements, latestStatement] = await Promise.all([
    listStatements(userId),
    listVerifiedStatementsWithInstallments(userId),
    getLatestVerifiedStatement(userId),
  ]);

  const currency = latestStatement?.currency ?? "LKR";
  const activeInstallments = dedupeActiveInstallments(verifiedStatements);
  const liability = summarizeInstallments(activeInstallments.map((a) => a.plan));
  const monthlyInstallmentCommitment = sumDecimals(activeInstallments.map((a) => a.plan.monthlyPayment));

  const totalMonthlySpending = latestStatement
    ? sumDecimals(
        latestStatement.transactions
          .filter((t) => t.direction === "DEBIT" && t.category !== "PAYMENTS_AND_REFUNDS")
          .map((t) => t.amount),
      )
    : null;

  const upcomingCompletions = [...activeInstallments]
    .filter((a) => a.plan.expectedCompletionDate)
    .sort((a, b) => a.plan.expectedCompletionDate!.getTime() - b.plan.expectedCompletionDate!.getTime())
    .slice(0, 5);

  if (recentStatements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed py-24 text-center">
        <h1 className="text-xl font-semibold">Welcome — let&apos;s analyze your first statement</h1>
        <p className="max-w-md text-muted-foreground">
          Upload a credit card statement image or PDF to see your installment commitments, spending, and payment
          forecasts in one place.
        </p>
        <Button nativeButton={false} render={<Link href="/upload" />} size="lg">
          <Upload className="size-4" /> Upload a statement
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <Button nativeButton={false} render={<Link href="/upload" />}>
          <Upload className="size-4" /> Upload statement
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Total Outstanding Balance" value={formatCurrency(latestStatement?.closingBalance ?? null, currency)} />
        <Stat label="Monthly Installment Commitment" value={formatCurrency(monthlyInstallmentCommitment, currency)} tone="debit" />
        <Stat label="Remaining Installment Liability" value={formatCurrency(liability.totalRemainingLiability, currency)} tone="debit" />
        <Stat label="Active Installment Plans" value={String(activeInstallments.length)} />
        <Stat label="Total Monthly Spending" value={formatCurrency(totalMonthlySpending, currency)} tone="debit" />
        <Stat label="Total Payments Received" value={formatCurrency(latestStatement?.paymentsReceived ?? null, currency)} tone="credit" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Statements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentStatements.slice(0, 5).map((s) => (
              <Link
                key={s.id}
                href={s.status === "NEEDS_REVIEW" ? `/statements/${s.id}/review` : `/statements/${s.id}`}
                className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted/50"
              >
                <div>
                  <p className="text-sm font-medium">{s.bankNameRaw ?? "Unknown bank"}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.statementDate ? new Date(s.statementDate).toLocaleDateString("en-LK", { year: "numeric", month: "short" }) : "—"}
                  </p>
                </div>
                <Badge variant={s.status === "VERIFIED" ? "default" : "secondary"}>{s.status.replace("_", " ")}</Badge>
              </Link>
            ))}
            <Button variant="link" className="px-2" nativeButton={false} render={<Link href="/statements" />}>
              View all statements <ArrowRight className="size-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Installment Completions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingCompletions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active installment plans.</p>
            ) : (
              upcomingCompletions.map((a) => (
                <div key={a.plan.id} className="flex items-center justify-between px-2 py-1.5">
                  <div>
                    <p className="text-sm font-medium">{a.plan.merchant}</p>
                    <p className="text-xs text-muted-foreground">{a.plan.installmentsRemaining} payment(s) left</p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {a.plan.expectedCompletionDate?.toLocaleDateString("en-LK", { year: "numeric", month: "short" })}
                  </p>
                </div>
              ))
            )}
            <Button variant="link" className="px-2" nativeButton={false} render={<Link href="/installments" />}>
              View installment tracker <ArrowRight className="size-3.5" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
