import type { ExtractedInstallment, ExtractedTransaction } from "@/types/extraction";
import { DATE_TOKEN, parseStatementDate } from "./dates";
import { categorizeTransaction } from "./categorize";

const AMOUNT_TOKEN = String.raw`(-?[\d,]+\.\d{2})`;

// Two leading dates (transaction + posting) are optional; most Sri Lankan
// bank exports only print one. The amount and an optional CR/DR marker close
// the line; everything between is the description. A little non-numeric
// noise is tolerated after that — photographed statements often have a pen
// mark, arrow or smudge near the amount that OCR reads as stray characters;
// as long as no further digits follow, it's safe to treat as noise rather
// than a second amount.
const LINE_RE = new RegExp(
  String.raw`^\s*(?<d1>${DATE_TOKEN})\s+(?:(?<d2>${DATE_TOKEN})\s+)?(?<desc>.+?)\s+${AMOUNT_TOKEN}\s*(?<marker>CR|DR)?[^\d]{0,20}$`,
  "i",
);

const INSTALLMENT_COUNT_RE = /\b(\d{1,2})\s*\/\s*(\d{1,3})\b/;
const INSTALLMENT_KEYWORDS = /\b(install?ment|instal?ment|ez\s*-?\s*pay|ez\s*plan|easy\s*payment|smart\s*pay|0%\s*(interest|plan))\b/i;

const SUMMARY_LINE_RE = /\b(opening balance|closing balance|previous balance|new balance|total (debits|credits|due|payable)|minimum (payment )?due|available credit|statement date|credit limit|page \d+ of \d+)\b/i;

interface ParsedLines {
  transactions: ExtractedTransaction[];
  installments: ExtractedInstallment[];
}

function cleanDescription(desc: string): string {
  return desc.replace(/\s{2,}/g, " ").trim();
}

export function parseTransactionLines(fullText: string, fallbackYear: number): ParsedLines {
  const lines = fullText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const transactions: ExtractedTransaction[] = [];
  const installments: ExtractedInstallment[] = [];
  // Merges repeated installment lines (one per statement) for the same plan.
  const installmentKeyToIndex = new Map<string, number>();

  for (const line of lines) {
    if (SUMMARY_LINE_RE.test(line)) continue;

    const match = line.match(LINE_RE);
    if (!match || !match.groups) continue;

    const { d1, d2, desc, marker } = match.groups;
    const amountMatch = line.match(new RegExp(`${AMOUNT_TOKEN}\\s*(CR|DR)?[^\\d]{0,20}$`, "i"));
    if (!amountMatch) continue;

    const amount = amountMatch[1].replace(/,/g, "").replace(/^-/, "");
    const isNegative = amountMatch[1].startsWith("-");
    const direction: "DEBIT" | "CREDIT" =
      /cr/i.test(marker ?? "") || isNegative ? "CREDIT" : "DEBIT";

    const description = cleanDescription(desc);
    if (description.length < 2) continue;

    const transactionDate = parseStatementDate(d1, fallbackYear);
    const postingDate = d2 ? parseStatementDate(d2, fallbackYear) : null;

    const isInstallmentLine = INSTALLMENT_KEYWORDS.test(description) || INSTALLMENT_COUNT_RE.test(description);
    let installmentIndex: number | null = null;

    if (isInstallmentLine) {
      const counts = description.match(INSTALLMENT_COUNT_RE);
      const merchant = description.replace(INSTALLMENT_COUNT_RE, "").replace(INSTALLMENT_KEYWORDS, "").trim() || description;
      const key = merchant.toUpperCase();

      if (installmentKeyToIndex.has(key)) {
        installmentIndex = installmentKeyToIndex.get(key)!;
      } else {
        const paid = counts ? Number(counts[1]) : null;
        const total = counts ? Number(counts[2]) : null;
        installments.push({
          merchant,
          description,
          originalAmount: null,
          totalPeriodMonths: total,
          installmentsPaid: paid,
          installmentsRemaining: total !== null && paid !== null ? total - paid : null,
          monthlyPayment: amount,
          startDate: null,
          expectedCompletionDate: null,
        });
        installmentIndex = installments.length - 1;
        installmentKeyToIndex.set(key, installmentIndex);
      }
    }

    transactions.push({
      transactionDate,
      postingDate,
      description,
      merchant: description,
      amount,
      direction,
      category: categorizeTransaction(description, isInstallmentLine, direction),
      type: isInstallmentLine ? "INSTALLMENT" : null,
      isLowConfidence: !transactionDate,
      rawText: line,
      installmentIndex,
    });
  }

  return { transactions, installments };
}
