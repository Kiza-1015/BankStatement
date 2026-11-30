import { redirect, notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStatementWithDetails } from "@/lib/data/statements";
import { ReviewForm } from "./review-form";
import type { EditableInstallment, EditableSummary, EditableTransaction } from "./types";

function toDateInput(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const statement = await getStatementWithDetails(data.user.id, id);
  if (!statement) notFound();

  if (statement.status === "VERIFIED") redirect(`/statements/${id}`);
  if (statement.status === "PROCESSING" || statement.status === "UPLOADED") redirect(`/statements/${id}`);

  const summary: EditableSummary = {
    bankNameRaw: statement.bankNameRaw,
    statementDate: toDateInput(statement.statementDate),
    statementPeriodStart: toDateInput(statement.statementPeriodStart),
    statementPeriodEnd: toDateInput(statement.statementPeriodEnd),
    openingBalance: statement.openingBalance?.toString() ?? null,
    closingBalance: statement.closingBalance?.toString() ?? null,
    totalDebits: statement.totalDebits?.toString() ?? null,
    totalCredits: statement.totalCredits?.toString() ?? null,
    paymentsReceived: statement.paymentsReceived?.toString() ?? null,
    minimumPaymentDue: statement.minimumPaymentDue?.toString() ?? null,
    totalAmountPayable: statement.totalAmountPayable?.toString() ?? null,
    availableCreditLimit: statement.availableCreditLimit?.toString() ?? null,
  };

  const transactions: EditableTransaction[] = statement.transactions.map((t) => ({
    id: t.id,
    deleted: false,
    transactionDate: toDateInput(t.transactionDate),
    description: t.description,
    merchant: t.merchant,
    amount: t.amount.toString(),
    direction: t.direction,
    category: t.category,
    isLowConfidence: t.isLowConfidence,
  }));

  const installments: EditableInstallment[] = statement.installmentPlans.map((p) => ({
    id: p.id,
    deleted: false,
    merchant: p.merchant,
    description: p.description,
    totalPeriodMonths: p.totalPeriodMonths,
    installmentsPaid: p.installmentsPaid,
    installmentsRemaining: p.installmentsRemaining,
    monthlyPayment: p.monthlyPayment.toString(),
    startDate: toDateInput(p.startDate),
    expectedCompletionDate: toDateInput(p.expectedCompletionDate),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Verify extracted statement</h1>
        <p className="text-muted-foreground">
          Automated extraction can miss or misread details. Check the figures below, fix anything wrong, then
          save to finish.
        </p>
      </div>
      <ReviewForm
        statementId={id}
        currency={statement.currency}
        initialSummary={summary}
        initialTransactions={transactions}
        initialInstallments={installments}
      />
    </div>
  );
}
