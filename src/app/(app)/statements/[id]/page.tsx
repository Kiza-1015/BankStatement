import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStatementWithDetails } from "@/lib/data/statements";
import { computeMonthlySummary } from "@/lib/analysis/monthly-summary";
import { summarizeInstallments } from "@/lib/analysis/installments";
import { MonthlySummaryCards } from "@/components/statements/summary-cards";
import { InstallmentBreakdownTable } from "@/components/statements/installment-table";
import { DeleteStatementButton } from "@/components/statements/delete-statement-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Pencil } from "lucide-react";

export default async function StatementDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const statement = await getStatementWithDetails(data.user.id, id);
  if (!statement) notFound();

  if (statement.status === "NEEDS_REVIEW") redirect(`/statements/${id}/review`);

  if (statement.status === "PROCESSING" || statement.status === "UPLOADED") {
    return (
      <Alert>
        <AlertTitle>Still processing</AlertTitle>
        <AlertDescription>This statement is being extracted. Refresh in a moment.</AlertDescription>
      </Alert>
    );
  }

  if (statement.status === "FAILED") {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Processing failed</AlertTitle>
          <AlertDescription>{statement.processingError ?? "An unknown error occurred."}</AlertDescription>
        </Alert>
        <DeleteStatementButton statementId={statement.id} />
      </div>
    );
  }

  const summary = computeMonthlySummary(statement);
  const installments = summarizeInstallments(statement.installmentPlans);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {statement.bankNameRaw ?? statement.account?.bankName ?? "Statement"}
            </h1>
            <Badge>Verified</Badge>
          </div>
          <p className="text-muted-foreground">
            {statement.statementDate
              ? new Date(statement.statementDate).toLocaleDateString("en-LK", { year: "numeric", month: "long", day: "numeric" })
              : "Statement date unknown"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/statements/${id}/review`} />}>
            <Pencil className="size-4" /> Edit
          </Button>
          <DeleteStatementButton statementId={statement.id} />
        </div>
      </div>

      {statement.reconciles === false ? (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>This statement doesn&apos;t reconcile</AlertTitle>
          <AlertDescription>{statement.reconciliationNote}</AlertDescription>
        </Alert>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Monthly Payment Summary</h2>
        <MonthlySummaryCards summary={summary} currency={statement.currency} />
      </section>

      <section className="space-y-3">
        <InstallmentBreakdownTable summary={installments} currency={statement.currency} />
      </section>
    </div>
  );
}
