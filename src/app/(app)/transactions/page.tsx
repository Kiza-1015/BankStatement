import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listAllTransactionsForUser } from "@/lib/data/statements";
import { TransactionHistoryTable } from "./transaction-table";
import type { TransactionRow } from "./types";

export default async function TransactionHistoryPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const transactions = await listAllTransactionsForUser(data.user.id);

  const rows: TransactionRow[] = transactions.map((t) => ({
    id: t.id,
    transactionDate: t.transactionDate ? t.transactionDate.toISOString() : null,
    description: t.description,
    merchant: t.merchant,
    amount: t.amount.toString(),
    direction: t.direction,
    category: t.category,
    bankName: t.statement.bankNameRaw,
    currency: t.statement.currency,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Transaction History</h1>
        <p className="text-muted-foreground">All transactions from your verified statements.</p>
      </div>
      <TransactionHistoryTable rows={rows} />
    </div>
  );
}
