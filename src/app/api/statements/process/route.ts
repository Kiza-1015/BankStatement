import { NextResponse } from "next/server";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";
import { deleteRawUploads, downloadStatementFile, hashBuffers, uploadStatementPage } from "@/lib/storage";
import { runExtractionPipeline, type SourceFile } from "@/lib/extraction/pipeline";
import { convertHeicToJpeg, isHeicFile } from "@/lib/extraction/heic";
import { DEFAULT_CURRENCY } from "@/lib/constants";
import type { TransactionCategory, TransactionDirection } from "@/generated/prisma";

export const runtime = "nodejs";
export const maxDuration = 120;

interface UploadedFile {
  index: number;
  path: string;
  type: string;
  name: string;
}

export async function POST(request: Request) {
  const t0 = Date.now();
  const mark = (label: string) => console.log(`[process] ${label} at +${Date.now() - t0}ms`);

  const user = await getCurrentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const userId = user.id;
  mark("authenticated");

  const body = await request.json().catch(() => null);
  const uploadId = typeof body?.uploadId === "string" ? body.uploadId : null;
  const currency = String(body?.currency || DEFAULT_CURRENCY);
  const files = Array.isArray(body?.files) ? (body.files as UploadedFile[]) : [];

  if (!uploadId || files.length === 0) {
    return NextResponse.json({ error: "Missing uploaded files." }, { status: 400 });
  }
  mark("request parsed");

  // Every uploaded file already landed in Storage directly from the
  // browser (see /api/statements/begin-upload) — this request is tiny JSON
  // with no risk of hitting Vercel's hard request-body size limit.
  const originalBuffers = await Promise.all(
    files.sort((a, b) => a.index - b.index).map((f) => downloadStatementFile(f.path)),
  );
  mark("raw files downloaded from storage");

  const contentHash = hashBuffers(originalBuffers);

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
  // out. Best-effort record it to this statement row — reading Postgres
  // directly is far more reliable than streaming Vercel's runtime logs.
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
    mark("final pages uploaded to storage");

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
    }, { timeout: 60_000 }); // Prisma's default transaction timeout is 5s.
    mark("db transaction done");

    await deleteRawUploads(userId, uploadId).catch(() => undefined);
  } catch (err) {
    console.error("[process] failed:", err);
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
