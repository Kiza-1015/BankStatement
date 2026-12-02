import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";
import { reconcileSummary } from "@/lib/extraction/reconcile";

// A statement with many rows does one sequential Prisma query per
// transaction/installment inside the transaction below (dozens of network
// round trips to the database) — on a real statement this routinely took
// several seconds locally, and easily exceeds Vercel's default serverless
// function timeout in production, which fails the save with no useful
// error on the client (it just sees the request die mid-flight).
export const runtime = "nodejs";
export const maxDuration = 120;

const decimalString = z.union([z.string(), z.null()]);

const SummarySchema = z.object({
  bankNameRaw: z.string().nullable(),
  statementDate: z.string().nullable(),
  statementPeriodStart: z.string().nullable(),
  statementPeriodEnd: z.string().nullable(),
  openingBalance: decimalString,
  closingBalance: decimalString,
  totalDebits: decimalString,
  totalCredits: decimalString,
  paymentsReceived: decimalString,
  minimumPaymentDue: decimalString,
  totalAmountPayable: decimalString,
  availableCreditLimit: decimalString,
});

const TransactionEditSchema = z.object({
  id: z.string(),
  deleted: z.boolean().default(false),
  transactionDate: z.string().nullable(),
  description: z.string().min(1),
  merchant: z.string().nullable(),
  amount: z.string(),
  direction: z.enum(["DEBIT", "CREDIT"]),
  category: z.enum([
    "SHOPPING", "FOOD_AND_RESTAURANTS", "FUEL_AND_TRANSPORT", "EDUCATION", "HEALTHCARE",
    "ENTERTAINMENT", "UTILITIES", "INSTALLMENTS", "BANK_FEES", "PAYMENTS_AND_REFUNDS", "OTHER",
  ]),
});

const InstallmentEditSchema = z.object({
  id: z.string(),
  deleted: z.boolean().default(false),
  merchant: z.string().min(1),
  description: z.string().nullable(),
  totalPeriodMonths: z.number().int().min(0),
  installmentsPaid: z.number().int().min(0),
  installmentsRemaining: z.number().int().min(0),
  monthlyPayment: z.string(),
  startDate: z.string().nullable(),
  expectedCompletionDate: z.string().nullable(),
});

const BodySchema = z.object({
  summary: SummarySchema,
  transactions: z.array(TransactionEditSchema),
  installments: z.array(InstallmentEditSchema),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const statement = await prisma.statement.findFirst({ where: { id, userId: user.id } });
  if (!statement) {
    return NextResponse.json({ error: "Statement not found." }, { status: 404 });
  }

  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload.", issues: parsed.error.issues }, { status: 400 });
  }
  const { summary, transactions, installments } = parsed.data;

  const reconciliation = reconcileSummary(summary);

  await prisma.$transaction(async (tx) => {
    await tx.statement.update({
      where: { id },
      data: {
        bankNameRaw: summary.bankNameRaw,
        statementDate: summary.statementDate ? new Date(summary.statementDate) : null,
        statementPeriodStart: summary.statementPeriodStart ? new Date(summary.statementPeriodStart) : null,
        statementPeriodEnd: summary.statementPeriodEnd ? new Date(summary.statementPeriodEnd) : null,
        openingBalance: summary.openingBalance,
        closingBalance: summary.closingBalance,
        totalDebits: summary.totalDebits,
        totalCredits: summary.totalCredits,
        paymentsReceived: summary.paymentsReceived,
        minimumPaymentDue: summary.minimumPaymentDue,
        totalAmountPayable: summary.totalAmountPayable,
        availableCreditLimit: summary.availableCreditLimit,
        reconciles: reconciliation.reconciles,
        reconciliationNote: reconciliation.note,
        status: "VERIFIED",
      },
    });

    for (const t of transactions) {
      const isNew = t.id.startsWith("new-");
      if (t.deleted) {
        if (!isNew) await tx.transaction.delete({ where: { id: t.id } }).catch(() => undefined);
        continue;
      }
      const data = {
        transactionDate: t.transactionDate ? new Date(t.transactionDate) : null,
        description: t.description,
        merchant: t.merchant,
        amount: t.amount,
        direction: t.direction,
        category: t.category,
        isManuallyEdited: true,
      };
      if (isNew) {
        await tx.transaction.create({ data: { ...data, statementId: id } });
      } else {
        await tx.transaction.update({ where: { id: t.id }, data });
      }
    }

    for (const p of installments) {
      const isNew = p.id.startsWith("new-");
      if (p.deleted) {
        if (!isNew) await tx.installmentPlan.delete({ where: { id: p.id } }).catch(() => undefined);
        continue;
      }
      const data = {
        merchant: p.merchant,
        description: p.description,
        totalPeriodMonths: p.totalPeriodMonths,
        installmentsPaid: p.installmentsPaid,
        installmentsRemaining: p.installmentsRemaining,
        monthlyPayment: p.monthlyPayment,
        startDate: p.startDate ? new Date(p.startDate) : null,
        expectedCompletionDate: p.expectedCompletionDate ? new Date(p.expectedCompletionDate) : null,
        isManuallyEdited: true,
      };
      if (isNew) {
        await tx.installmentPlan.create({ data: { ...data, statementId: id } });
      } else {
        await tx.installmentPlan.update({ where: { id: p.id }, data });
      }
    }
  }, { timeout: 60_000 });
  // (Prisma's default transaction timeout is 5s — too short once a statement
  // has enough rows that the sequential creates/updates above add up.)

  return NextResponse.json({ ok: true });
}
