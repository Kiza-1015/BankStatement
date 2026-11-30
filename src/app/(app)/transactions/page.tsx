import { getCurrentUser } from "@/lib/auth/current-user";
import { listAllTransactionsForUser } from "@/lib/data/statements";
import { TransactionHistoryTable } from "./transaction-table";
import type { TransactionRow } from "./types";

export default async function TransactionHistoryPage() {
  const { id: userId } = await getCurrentUser();

  const transactions = await listAllTransactionsForUser(userId);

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
