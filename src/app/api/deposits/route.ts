import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

const BodySchema = z.object({
  bankName: z.string().min(1),
  amount: z.string(),
  interestRate: z.string(),
  startDate: z.string().nullable(),
  renewDate: z.string(),
});

export async function POST(request: Request) {
  const user = await getCurrentUserOrNull();
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload.", issues: parsed.error.issues }, { status: 400 });
  }
  const b = parsed.data;

  const fd = await prisma.fixedDeposit.create({
    data: {
      userId: user.id,
      bankName: b.bankName,
      amount: b.amount,
      interestRate: b.interestRate,
      startDate: b.startDate ? new Date(b.startDate) : null,
      renewDate: new Date(b.renewDate),
    },
  });

  return NextResponse.json({ id: fd.id });
}
