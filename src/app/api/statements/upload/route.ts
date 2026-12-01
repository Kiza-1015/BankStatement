import { NextResponse } from "next/server";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";
import { hashBuffers, uploadStatementPage } from "@/lib/storage";
import { runExtractionPipeline, type SourceFile } from "@/lib/extraction/pipeline";
import { convertHeicToJpeg, isHeicFile } from "@/lib/extraction/heic";
import { DEFAULT_CURRENCY } from "@/lib/constants";
import type { TransactionCategory, TransactionDirection } from "@/generated/prisma";

export const runtime = "nodejs";
export const maxDuration = 120;

// iOS Safari / the Files app frequently send HEIC photos with an empty or
// generic ("application/octet-stream") MIME type, so these are validated by
// filename extension too (see isHeicFile).
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
]);
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function POST(request: Request) {
  const t0 = Date.now();
  const mark = (label: string) => console.log(`[upload] ${label} at +${Date.now() - t0}ms`);

  const user = await getCurrentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const userId = user.id;
  mark("authenticated");

  const formData = await request.formData();
  mark("formData parsed");
  const files = formData.getAll("files").filter((f): f is File => f instanceof File);
  const currency = String(formData.get("currency") || DEFAULT_CURRENCY);

  if (files.length === 0) {
    return NextResponse.json({ error: "No files were uploaded." }, { status: 400 });
  }
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type) && !isHeicFile(file.type, file.name)) {
      return NextResponse.json({ error: `Unsupported file type: ${file.type || file.name}` }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: `${file.name} is larger than 20MB.` }, { status: 400 });
    }
  }

  const originalBuffers = await Promise.all(files.map(async (f) => Buffer.from(await f.arrayBuffer())));
  const contentHash = hashBuffers(originalBuffers);
  mark("buffers read + hashed");

  // Convert HEIC/HEIF (iPhone photos) to JPEG up front — nothing downstream
  // (OCR, storage, preview) needs to know the format ever existed.
  const buffers: Buffer[] = [];
  const mimeTypes: string[] = [];
  for (let i = 0; i < files.length; i++) {
    if (isHeicFile(files[i].type, files[i].name)) {
      buffers.push(await convertHeicToJpeg(originalBuffers[i]));
      mimeTypes.push("image/jpeg");
    } else {
      buffers.push(originalBuffers[i]);
      mimeTypes.push(files[i].type);
    }
  }

  mark("HEIC conversion done");

  const duplicate = await prisma.statement.findFirst({
    where: { userId, contentHash },
    orderBy: { createdAt: "desc" },
  });
  mark("duplicate check done");

  const statement = await prisma.statement.create({
    data: {
      userId,
      currency,
      status: "PROCESSING",
      contentHash,
      duplicateOfStatementId: duplicate?.id ?? null,
    },
  });
  mark("statement row created");

  // A crash inside tesseract.js's worker thread can be an uncaught
  // exception at the process level, which skips the try/catch below
  // entirely and leaves the request hanging until Vercel's gateway times
  // out (looks like a plain timeout from the browser, with nothing in our
  // own error handling to explain it). Best-effort record it to this
  // statement row — reading Postgres directly is far more reliable than
  // streaming Vercel's runtime logs.
  const crashHandler = (err: unknown) => {
    const message = err instanceof Error ? `${err.message}\n${err.stack}` : String(err);
    prisma.statement
      .update({ where: { id: statement.id }, data: { status: "FAILED", processingError: `CRASH: ${message}` } })
      .catch(() => undefined);
  };
  process.once("uncaughtException", crashHandler);
  process.once("unhandledRejection", crashHandler);

  try {
    const storagePaths: string[] = [];
    for (let i = 0; i < buffers.length; i++) {
      const path = await uploadStatementPage(userId, statement.id, i + 1, buffers[i], mimeTypes[i]);
      storagePaths.push(path);
    }
    mark("files uploaded to storage");

    const sourceFiles: SourceFile[] = buffers.map((buffer, i) => ({
      buffer,
      mimeType: mimeTypes[i],
    }));

    const result = await runExtractionPipeline(sourceFiles, currency);
    mark("extraction pipeline done");

    await prisma.$transaction(async (tx) => {
      await tx.statementPage.createMany({
        data: result.pages.map((page) => ({
          statementId: statement.id,
          pageNumber: page.pageNumber,
          storagePath: storagePaths[page.sourceFileIndex],
          rawOcrText: page.text,
          ocrConfidence: page.confidence,
        })),
      });

      const createdPlans = await Promise.all(
        result.installments.map((plan) =>
          tx.installmentPlan.create({
            data: {
              statementId: statement.id,
              merchant: plan.merchant,
              description: plan.description,
              originalAmount: plan.originalAmount,
              totalPeriodMonths: plan.totalPeriodMonths ?? 0,
              installmentsPaid: plan.installmentsPaid ?? 0,
              installmentsRemaining: plan.installmentsRemaining ?? 0,
              monthlyPayment: plan.monthlyPayment,
              startDate: plan.startDate ? new Date(plan.startDate) : null,
              expectedCompletionDate: plan.expectedCompletionDate ? new Date(plan.expectedCompletionDate) : null,
            },
          }),
        ),
      );

      await tx.transaction.createMany({
        data: result.transactions.map((t) => ({
          statementId: statement.id,
          transactionDate: t.transactionDate ? new Date(t.transactionDate) : null,
          postingDate: t.postingDate ? new Date(t.postingDate) : null,
          description: t.description,
          merchant: t.merchant,
          amount: t.amount,
          direction: t.direction as TransactionDirection,
          category: t.category as TransactionCategory,
          type: t.type,
          isLowConfidence: t.isLowConfidence,
          rawText: t.rawText,
          installmentPlanId: t.installmentIndex !== null ? createdPlans[t.installmentIndex].id : null,
        })),
      });

      await tx.statement.update({
        where: { id: statement.id },
        data: {
          bankNameRaw: result.summary.bankNameRaw,
          statementDate: result.summary.statementDate ? new Date(result.summary.statementDate) : null,
          statementPeriodStart: result.summary.statementPeriodStart ? new Date(result.summary.statementPeriodStart) : null,
          statementPeriodEnd: result.summary.statementPeriodEnd ? new Date(result.summary.statementPeriodEnd) : null,
          openingBalance: result.summary.openingBalance,
          closingBalance: result.summary.closingBalance,
          totalDebits: result.summary.totalDebits,
          totalCredits: result.summary.totalCredits,
          paymentsReceived: result.summary.paymentsReceived,
          minimumPaymentDue: result.summary.minimumPaymentDue,
          totalAmountPayable: result.summary.totalAmountPayable,
          availableCreditLimit: result.summary.availableCreditLimit,
          reconciles: result.reconciliation.reconciles,
          reconciliationNote: result.reconciliation.note,
          status: "NEEDS_REVIEW",
        },
      });
    });
    mark("db transaction done");
  } catch (err) {
    console.error("[upload] failed:", err);
    const detail =
      err instanceof Error
        ? `${err.name}: ${err.message}\n${err.stack ?? ""}`
        : (() => {
            try {
              return JSON.stringify(err);
            } catch {
              return String(err);
            }
          })();
    await prisma.statement.update({
      where: { id: statement.id },
      data: { status: "FAILED", processingError: detail },
    });
    return NextResponse.json({ statementId: statement.id, error: "Processing failed." }, { status: 500 });
  } finally {
    process.removeListener("uncaughtException", crashHandler);
    process.removeListener("unhandledRejection", crashHandler);
  }

  mark("responding");
  return NextResponse.json({ statementId: statement.id });
}
