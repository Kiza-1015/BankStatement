import path from "path";
import fs from "fs";
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";
import type { ExtractedPage } from "@/types/extraction";

// Bundled alongside the app (see next.config.ts's outputFileTracingIncludes)
// so tesseract.js never needs to download its language model over the
// network — on Vercel every cold invocation gets a fresh, empty /tmp, so
// relying on a runtime download there is slow at best and a hard failure
// point at worst.
const TESSDATA_PATH = path.join(process.cwd(), "src/lib/extraction/tessdata");

/**
 * Above this, OCR time grows roughly with pixel count for little accuracy
 * benefit — modern phone cameras easily produce 3000-4000px-wide photos,
 * which is far more detail than tesseract needs to read printed statement
 * text and was the main reason uploads felt slow.
 */
const MAX_OCR_DIMENSION = 2200;

async function downscaleForOcr(buffer: Buffer): Promise<Buffer> {
  const image = await loadImage(buffer);
  const longestSide = Math.max(image.width, image.height);
  if (longestSide <= MAX_OCR_DIMENSION) return buffer;

  const scale = MAX_OCR_DIMENSION / longestSide;
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);

  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, width, height);
  return canvas.toBuffer("image/jpeg", 92);
}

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
  const tessdataFile = path.join(TESSDATA_PATH, "eng.traineddata");
  console.log(`[ocr] cwd=${process.cwd()} tessdataFile=${tessdataFile} exists=${fs.existsSync(tessdataFile)}`);
  const { createWorker } = await import("tesseract.js");
  console.log("[ocr] tesseract.js imported, creating worker...");
  // cachePath: the working directory is read-only on serverless platforms
  // (e.g. Vercel allows writes only under /tmp).
  // langPath + gzip: read the bundled language file straight off disk
  // instead of fetching it — see TESSDATA_PATH above.
  const worker = await createWorker("eng", undefined, {
    cachePath: "/tmp",
    langPath: TESSDATA_PATH,
    gzip: false,
    logger: (m) => console.log("[ocr worker]", JSON.stringify(m)),
  });
  console.log("[ocr] worker created, recognizing...");
  try {
    const { data } = await worker.recognize(buffer);
    console.log("[ocr] recognize done");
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
  console.log("[ocr] extractImagePage: downscaling...");
  const resized = await downscaleForOcr(buffer);
  console.log("[ocr] extractImagePage: downscaled, size=", resized.length);
  const { text, confidence } = await ocrImageBuffer(resized);
  return { pageNumber: 1, sourceFileIndex, text, confidence, source: "ocr" };
}
