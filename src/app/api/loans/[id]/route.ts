import { NextResponse } from "next/server";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUserOrNull();
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const deleted = await prisma.bankLoan.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Loan not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
