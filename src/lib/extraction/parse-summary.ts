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

export function parseSummary(fullText: string): ExtractedSummary {
  const flat = fullText.replace(/\s+/g, " ");

  const bankNameRaw = KNOWN_BANKS.find((bank) => flat.toLowerCase().includes(bank.toLowerCase())) ?? null;

  const statementDate = matchDate(flat, ["Statement Date", "Statement Issue Date", "Billing Date"]);
  const statementPeriodEnd = statementDate ?? matchDate(flat, ["Statement Period To", "Period Ending", "To"]);
  const statementPeriodStart = matchDate(flat, ["Statement Period From", "Period From", "From"]);

  return {
    bankNameRaw,
    statementDate,
    statementPeriodStart,
    statementPeriodEnd,
    openingBalance: matchAmount(flat, ["Opening Balance", "Previous Balance", "Balance Brought Forward", "Balance B\\/F"]),
    closingBalance: matchAmount(flat, ["Closing Balance", "New Balance", "Current Balance", "Statement Balance", "Balance C\\/F"]),
    totalDebits: matchAmount(flat, ["Total Debits", "Total Purchases", "Total Charges"]),
    totalCredits: matchAmount(flat, ["Total Credits", "Total Payments", "Payments? Received"]),
    paymentsReceived: matchAmount(flat, ["Payments? Received", "Total Payments"]),
    minimumPaymentDue: matchAmount(flat, ["Minimum (?:Payment )?Due", "Min\\.? Due", "Minimum Amount Due"]),
    totalAmountPayable: matchAmount(flat, ["Total Amount (?:Due|Payable)", "Amount Payable", "Total Outstanding"]),
    availableCreditLimit: matchAmount(flat, ["Available Credit(?: Limit)?", "Available Limit"]),
  };
}
