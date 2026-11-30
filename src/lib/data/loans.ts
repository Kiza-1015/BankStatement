import { prisma } from "@/lib/db/prisma";

export function listBankLoans(userId: string) {
  return prisma.bankLoan.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}

export function listFixedDeposits(userId: string) {
  return prisma.fixedDeposit.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}
