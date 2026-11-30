import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

const BodySchema = z.object({
  bankName: z.string().min(1),
  loanType: z.enum(["PERSONAL", "VEHICLE", "PROPERTY", "FD_BACKED", "EDUCATION", "BUSINESS", "OTHER"]),
  originalAmount: z.string(),
  remainingAmount: z.string(),
  monthlyInstallment: z.string(),
  interestRate: z.string().nullable(),
  startDate: z.string().nullable(),
});

export async function POST(request: Request) {
  const user = await getCurrentUserOrNull();
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload.", issues: parsed.error.issues }, { status: 400 });
  }
  const b = parsed.data;

  const loan = await prisma.bankLoan.create({
    data: {
      userId: user.id,
      bankName: b.bankName,
      loanType: b.loanType,
      originalAmount: b.originalAmount,
      remainingAmount: b.remainingAmount,
      monthlyInstallment: b.monthlyInstallment,
      interestRate: b.interestRate,
      startDate: b.startDate ? new Date(b.startDate) : null,
    },
  });

  return NextResponse.json({ id: loan.id });
}
