import type { TransactionCategory } from "@/generated/prisma";

/** Raw per-page OCR/text output, kept for auditing. */
export interface ExtractedPage {
  pageNumber: number; // sequential across all uploaded files, 1-based
  sourceFileIndex: number; // which uploaded file this page came from
  text: string;
  confidence: number | null; // 0-100, null when text came from a PDF text layer (not OCR)
  source: "pdf-text" | "ocr";
}

export interface ExtractedSummary {
  bankNameRaw: string | null;
  statementDate: string | null; // ISO date
  statementPeriodStart: string | null;
  statementPeriodEnd: string | null;
  openingBalance: string | null; // decimal strings — never floats
  closingBalance: string | null;
  totalDebits: string | null;
  totalCredits: string | null;
  paymentsReceived: string | null;
  minimumPaymentDue: string | null;
  totalAmountPayable: string | null;
  availableCreditLimit: string | null;
}

export interface ExtractedTransaction {
  transactionDate: string | null;
  postingDate: string | null;
  description: string;
  merchant: string | null;
  amount: string;
  direction: "DEBIT" | "CREDIT";
  category: TransactionCategory;
  type: string | null;
  isLowConfidence: boolean;
  rawText: string;
  /** Index into ExtractedResult.installments, when this line looks like an installment. */
  installmentIndex: number | null;
}

export interface ExtractedInstallment {
  merchant: string;
  description: string | null;
  originalAmount: string | null;
  totalPeriodMonths: number | null;
  installmentsPaid: number | null;
  installmentsRemaining: number | null;
  monthlyPayment: string;
  startDate: string | null;
  expectedCompletionDate: string | null;
}

export interface ReconciliationResult {
  checked: boolean;
  reconciles: boolean | null;
  note: string | null;
}

export interface ExtractedResult {
  pages: ExtractedPage[];
  summary: ExtractedSummary;
  transactions: ExtractedTransaction[];
  installments: ExtractedInstallment[];
  reconciliation: ReconciliationResult;
  currency: string;
}
