import type { ExtractedSummary } from "@/types/extraction";
import { DATE_TOKEN, parseStatementDate } from "./dates";

const AMOUNT = String.raw`(?:Rs\.?|LKR|\$|USD)?\s*(-?[\d,]+\.\d{2})`;

const KNOWN_BANKS = [
  "Commercial Bank of Ceylon",
  "Hatton National Bank",
  "HNB",
  "Sampath Bank",
  "Nations Trust Bank",
  "NTB",
  "Bank of Ceylon",
  "People's Bank",
  "DFCC Bank",
  "Seylan Bank",
  "Union Bank",
  "Pan Asia Bank",
  "Cargills Bank",
  "Amana Bank",
  "HSBC",
  "Standard Chartered",
  "American Express",
];

/**
 * Where the transaction table starts — summary-field labels are only
 * searched for before this point. Without this, a label like "Payments
 * Received" can accidentally match inside a transaction description (e.g.
 * "PAYMENT RECEIVED - CEFT") further down the page.
 */
const TRANSACTION_TABLE_START_RE = /(post\s*date|transaction\s*date)[^.]{0,40}(description|amount)/i;

function matchAmount(text: string, labels: string[]): string | null {
  for (const label of labels) {
    const re = new RegExp(`${label}[^\\n\\d]{0,20}${AMOUNT}`, "i");
    const m = text.match(re);
    if (m) return m[1].replace(/,/g, "");
  }
  return null;
}

function matchDate(text: string, labels: string[]): string | null {
  for (const label of labels) {
    const re = new RegExp(`${label}[:\\s]{1,10}(${DATE_TOKEN})`, "i");
    const m = text.match(re);
    if (m) {
      const parsed = parseStatementDate(m[1].trim());
      if (parsed) return parsed;
    }
  }
  return null;
}

/**
 * Fallback for the common "Account Summary" table — a header row (Page /
 * Opening Balance / Debits / Credits / Closing or Clearing Balance) followed
 * by one data row with the four figures in that order. OCR on a photographed
 * statement often garbles the header words and the label-proximity search in
 * matchAmount can't reliably bridge the distance, but the four amounts
 * usually survive cleanly in sequence.
 */
function matchAccountSummaryRow(text: string): { opening: string | null; debits: string | null; credits: string | null; closing: string | null } {
  const re = new RegExp(`Page.{0,20}?${AMOUNT}.{0,20}?${AMOUNT}.{0,20}?${AMOUNT}.{0,20}?${AMOUNT}`, "i");
  const m = text.match(re);
  if (!m) return { opening: null, debits: null, credits: null, closing: null };
  const [, opening, debits, credits, closing] = m;
  return {
    opening: opening?.replace(/,/g, "") ?? null,
    debits: debits?.replace(/,/g, "") ?? null,
    credits: credits?.replace(/,/g, "") ?? null,
    closing: closing?.replace(/,/g, "") ?? null,
  };
}

export function parseSummary(fullText: string): ExtractedSummary {
  const flat = fullText.replace(/\s+/g, " ");

  const bankNameRaw = KNOWN_BANKS.find((bank) => flat.toLowerCase().includes(bank.toLowerCase())) ?? null;

  const tableStart = flat.search(TRANSACTION_TABLE_START_RE);
  const headerText = tableStart >= 0 ? flat.slice(0, tableStart) : flat;

  const statementDate = matchDate(headerText, ["Statement Date", "Statement Issue Date", "Billing Date"]);
  const statementPeriodEnd = statementDate ?? matchDate(headerText, ["Statement Period To", "Period Ending", "To"]);
  const statementPeriodStart = matchDate(headerText, ["Statement Period From", "Period From", "From"]);

  const summaryRow = matchAccountSummaryRow(headerText);

  return {
    bankNameRaw,
    statementDate,
    statementPeriodStart,
    statementPeriodEnd,
    openingBalance: matchAmount(headerText, ["Opening Balance", "Previous Balance", "Balance Brought Forward", "Balance B\\/F"]) ?? summaryRow.opening,
    closingBalance:
      matchAmount(headerText, ["Clearing Balance", "Closing Balance", "New Balance", "Current Balance", "Statement Balance", "Balance C\\/F"]) ??
      summaryRow.closing,
    totalDebits: matchAmount(headerText, ["Total Debits", "Total Purchases", "Total Charges"]) ?? summaryRow.debits,
    totalCredits: matchAmount(headerText, ["Total Credits", "Total Payments", "Payments? Received"]) ?? summaryRow.credits,
    paymentsReceived: matchAmount(headerText, ["Payments? Received", "Total Payments"]),
    minimumPaymentDue: matchAmount(headerText, ["Minimum (?:Payment )?Due", "Min\\.? Due", "Minimum Amount Due"]),
    totalAmountPayable: matchAmount(headerText, ["Total Amount (?:Due|Payable)", "Amount Payable", "Total Outstanding"]),
    availableCreditLimit: matchAmount(headerText, ["Available Credit(?: Limit)?", "Available Limit"]),
  };
}
