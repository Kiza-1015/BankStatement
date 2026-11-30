import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

const BodySchema = z.object({
  paidDate: z.string(),
  amount: z.string().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const plan = await prisma.installmentPlan.findFirst({
    where: { id, statement: { userId: user.id } },
  });
  if (!plan) {
    return NextResponse.json({ error: "Installment plan not found." }, { status: 404 });
  }

  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }
  const { paidDate, amount } = parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.installmentPayment.create({
      data: {
        installmentPlanId: plan.id,
        paidDate: new Date(paidDate),
        amount: amount ?? plan.monthlyPayment,
      },
    });

    return tx.installmentPlan.update({
      where: { id: plan.id },
      data: {
        installmentsPaid: Math.min(plan.installmentsPaid + 1, plan.totalPeriodMonths || plan.installmentsPaid + 1),
        installmentsRemaining: Math.max(plan.installmentsRemaining - 1, 0),
      },
    });
  });

  return NextResponse.json({
    installmentsPaid: updated.installmentsPaid,
    installmentsRemaining: updated.installmentsRemaining,
  });
}
