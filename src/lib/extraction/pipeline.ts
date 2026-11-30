import type { ExtractedPage, ExtractedResult } from "@/types/extraction";
import { extractImagePage, extractPdfPages } from "./ocr";
import { parseSummary } from "./parse-summary";
import { parseTransactionLines } from "./parse-transactions";
import { reconcileSummary } from "./reconcile";

export interface SourceFile {
  buffer: Buffer;
  mimeType: string;
}

function addMonths(iso: string, months: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export async function runExtractionPipeline(files: SourceFile[], currency: string): Promise<ExtractedResult> {
  const pages: ExtractedPage[] = [];

  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];
    if (file.mimeType === "application/pdf") {
      pages.push(...(await extractPdfPages(file.buffer, fileIndex)));
    } else {
      pages.push(await extractImagePage(file.buffer, fileIndex));
    }
  }

  // Renumber sequentially across the whole upload; original per-file page
  // numbers are preserved implicitly by array order.
  pages.forEach((p, i) => (p.pageNumber = i + 1));

  const fullText = pages.map((p) => p.text).join("\n");
  const summary = parseSummary(fullText);
  const fallbackYear = summary.statementDate
    ? new Date(summary.statementDate).getUTCFullYear()
    : new Date().getUTCFullYear();

  const { transactions, installments } = parseTransactionLines(fullText, fallbackYear);

  const anchorDate = summary.statementDate ?? new Date().toISOString().slice(0, 10);
  for (const installment of installments) {
    if (installment.installmentsRemaining !== null && installment.installmentsRemaining >= 0) {
      installment.expectedCompletionDate = addMonths(anchorDate, installment.installmentsRemaining);
    }
  }

  const reconciliation = reconcileSummary(summary);

  return {
    pages,
    summary,
    transactions,
    installments,
    reconciliation,
    currency,
  };
}
