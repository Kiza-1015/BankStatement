const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/**
 * The date token pattern shared by the transaction-line and label regexes.
 * Order matters: the full DD/MM/YYYY form is tried before the bare DD/MM
 * form, so a full date never gets truncated to just its first two parts.
 * Many Sri Lankan statements print transaction dates as DD/MM with no year
 * at all, relying on the statement date for context.
 */
export const DATE_TOKEN = String.raw`\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}(?:\s+\d{2,4})?|\d{1,2}[\/\-]\d{1,2}`;

/**
 * Parses a date found on a statement into an ISO (YYYY-MM-DD) string.
 * Returns null rather than guessing when the format is not recognized —
 * callers must never invent a missing date.
 */
export function parseStatementDate(raw: string | null | undefined, fallbackYear?: number): string | null {
  if (!raw) return null;
  const text = raw.trim();

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (day-first, as used in Sri Lanka/UK)
  const numeric = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]);
    let year = Number(numeric[3]);
    if (year < 100) year += year < 70 ? 2000 : 1900;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return toIso(year, month - 1, day);
  }

  // "01 Oct 2024", "01 October", "01 Oct"
  const worded = text.match(/^(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{2,4}))?$/);
  if (worded) {
    const day = Number(worded[1]);
    const monthKey = worded[2].slice(0, 3).toLowerCase();
    const month = MONTHS[monthKey];
    if (month === undefined) return null;
    let year = worded[3] ? Number(worded[3]) : fallbackYear;
    if (!year) return null;
    if (year < 100) year += year < 70 ? 2000 : 1900;
    return toIso(year, month, day);
  }

  // DD/MM with no year — common on statements that print a short
  // transaction/posting date and rely on the statement date for the year.
  const twoPart = text.match(/^(\d{1,2})[\/\-](\d{1,2})$/);
  if (twoPart && fallbackYear) {
    const day = Number(twoPart[1]);
    const month = Number(twoPart[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return toIso(fallbackYear, month - 1, day);
  }

  return null;
}

function toIso(year: number, monthIndex: number, day: number): string | null {
  const date = new Date(Date.UTC(year, monthIndex, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== monthIndex || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}
