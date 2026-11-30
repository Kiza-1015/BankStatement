import { createCanvas, type Canvas } from "@napi-rs/canvas";
import type { ExtractedPage } from "@/types/extraction";

// pdfjs-dist's legacy Node build works without a DOM. It normally loads its
// worker by dynamically importing a relative "./pdf.worker.mjs" path, which
// breaks once this file is bundled (Turbopack/webpack move chunks around).
// Preloading the worker module onto globalThis.pdfjsWorker makes pdfjs use
// it directly instead of resolving that broken path.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pdfjsLib: any = null;
async function getPdfjs() {
  if (!pdfjsLib) {
    const [lib, worker] = await Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      import("pdfjs-dist/legacy/build/pdf.worker.mjs"),
    ]);
    (globalThis as Record<string, unknown>).pdfjsWorker = worker;
    pdfjsLib = lib;
  }
  return pdfjsLib;
}

/** Minimum characters of embedded text before we trust a PDF page is not scanned. */
const MIN_TEXT_LAYER_CHARS = 20;

class NodeCanvasFactory {
  create(width: number, height: number) {
    const canvas = createCanvas(width, height);
    const context = canvas.getContext("2d");
    return { canvas, context };
  }
  reset(canvasAndContext: { canvas: Canvas }, width: number, height: number) {
    canvasAndContext.canvas.width = width;
    canvasAndContext.canvas.height = height;
  }
  destroy(canvasAndContext: { canvas: Canvas | null }) {
    canvasAndContext.canvas = null;
  }
}

async function ocrImageBuffer(buffer: Buffer): Promise<{ text: string; confidence: number }> {
  const { createWorker } = await import("tesseract.js");
  // The current working directory is read-only on serverless platforms
  // (e.g. Vercel allows writes only under /tmp) — tesseract.js otherwise
  // tries to cache its downloaded language model next to the project files.
  const worker = await createWorker("eng", undefined, { cachePath: "/tmp" });
  try {
    const { data } = await worker.recognize(buffer);
    return { text: data.text, confidence: data.confidence };
  } finally {
    await worker.terminate();
  }
}

/** Renders one PDF page to a PNG buffer at a resolution good for OCR. */
async function renderPdfPageToPng(page: {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: unknown) => { promise: Promise<void> };
}): Promise<Buffer> {
  const viewport = page.getViewport({ scale: 2.2 });
  const canvasFactory = new NodeCanvasFactory();
  const { canvas, context } = canvasFactory.create(
    Math.ceil(viewport.width),
    Math.ceil(viewport.height),
  );

  await page.render({
    canvasContext: context,
    viewport,
    canvasFactory,
  }).promise;

  return (canvas as Canvas).toBuffer("image/png");
}

/**
 * Extracts text from every page of a PDF. Pages with a usable text layer are
 * read directly (fast, exact); pages that look scanned fall back to
 * rasterize-then-OCR with tesseract.js.
 */
export async function extractPdfPages(buffer: Buffer, sourceFileIndex: number): Promise<ExtractedPage[]> {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: ExtractedPage[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const textContent = await page.getTextContent();
    const text = textContent.items
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((item: any) => (item.str ?? "") + (item.hasEOL ? "\n" : " "))
      .join("");

    if (text.trim().length >= MIN_TEXT_LAYER_CHARS) {
      pages.push({ pageNumber: i, sourceFileIndex, text, confidence: null, source: "pdf-text" });
      continue;
    }

    const png = await renderPdfPageToPng(page);
    const { text: ocrText, confidence } = await ocrImageBuffer(png);
    pages.push({ pageNumber: i, sourceFileIndex, text: ocrText, confidence, source: "ocr" });
  }

  return pages;
}

export async function extractImagePage(buffer: Buffer, sourceFileIndex: number): Promise<ExtractedPage> {
  const { text, confidence } = await ocrImageBuffer(buffer);
  return { pageNumber: 1, sourceFileIndex, text, confidence, source: "ocr" };
}
