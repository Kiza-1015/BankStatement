import type { TransactionCategory } from "@/generated/prisma";

export interface EditableSummary {
  bankNameRaw: string | null;
  statementDate: string | null;
  statementPeriodStart: string | null;
  statementPeriodEnd: string | null;
  openingBalance: string | null;
  closingBalance: string | null;
  totalDebits: string | null;
  totalCredits: string | null;
  paymentsReceived: string | null;
  minimumPaymentDue: string | null;
  totalAmountPayable: string | null;
  availableCreditLimit: string | null;
}

export interface EditableTransaction {
  id: string;
  deleted: boolean;
  transactionDate: string | null;
  description: string;
  merchant: string | null;
  amount: string;
  direction: "DEBIT" | "CREDIT";
  category: TransactionCategory;
  isLowConfidence: boolean;
}

export interface EditableInstallment {
  id: string;
  deleted: boolean;
  merchant: string;
  description: string | null;
  totalPeriodMonths: number;
  installmentsPaid: number;
  installmentsRemaining: number;
  monthlyPayment: string;
  startDate: string | null;
  expectedCompletionDate: string | null;
}
