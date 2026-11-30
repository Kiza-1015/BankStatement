import { prisma } from "@/lib/db/prisma";

export function listStatements(userId: string) {
  return prisma.statement.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { transactions: true, installmentPlans: true } },
      account: true,
    },
  });
}

/** Fetches a statement with its full detail, scoped to the owning user. Returns null if not found/not owned. */
export function getStatementWithDetails(userId: string, statementId: string) {
  return prisma.statement.findFirst({
    where: { id: statementId, userId },
    include: {
      pages: { orderBy: { pageNumber: "asc" } },
      transactions: { orderBy: [{ transactionDate: "asc" }, { createdAt: "asc" }] },
      installmentPlans: { orderBy: { monthlyPayment: "desc" } },
      account: true,
    },
  });
}

export function listVerifiedStatementsWithInstallments(userId: string) {
  return prisma.statement.findMany({
    where: { userId, status: "VERIFIED" },
    include: {
      installmentPlans: {
        include: { payments: { orderBy: { paidDate: "desc" }, take: 1 } },
      },
    },
    orderBy: [{ statementDate: "desc" }, { createdAt: "desc" }],
  });
}

export function listAllTransactionsForUser(userId: string) {
  return prisma.transaction.findMany({
    where: { statement: { userId, status: "VERIFIED" } },
    include: { statement: { select: { id: true, bankNameRaw: true, statementDate: true, currency: true } } },
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
  });
}

export function getLatestVerifiedStatement(userId: string) {
  return prisma.statement.findFirst({
    where: { userId, status: "VERIFIED" },
    orderBy: [{ statementDate: "desc" }, { createdAt: "desc" }],
    include: {
      transactions: true,
      installmentPlans: true,
    },
  });
}

export async function deleteStatement(userId: string, statementId: string) {
  const statement = await prisma.statement.findFirst({ where: { id: statementId, userId } });
  if (!statement) return null;
  await prisma.statement.delete({ where: { id: statementId } });
  return statement;
}
