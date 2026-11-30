import type { TransactionCategory } from "@/generated/prisma";

export interface TransactionRow {
  id: string;
  transactionDate: string | null;
  description: string;
  merchant: string | null;
  amount: string;
  direction: "DEBIT" | "CREDIT";
  category: TransactionCategory;
  bankName: string | null;
  currency: string;
}
