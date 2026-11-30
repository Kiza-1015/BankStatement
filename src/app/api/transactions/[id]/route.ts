import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/db/prisma";

const PatchSchema = z.object({
  category: z.enum([
    "SHOPPING", "FOOD_AND_RESTAURANTS", "FUEL_AND_TRANSPORT", "EDUCATION", "HEALTHCARE",
    "ENTERTAINMENT", "UTILITIES", "INSTALLMENTS", "BANK_FEES", "PAYMENTS_AND_REFUNDS", "OTHER",
  ]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const parsed = PatchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const transaction = await prisma.transaction.findFirst({
    where: { id, statement: { userId: authData.user.id } },
  });
  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }

  await prisma.transaction.update({
    where: { id },
    data: { category: parsed.data.category, isManuallyEdited: true },
  });

  return NextResponse.json({ ok: true });
}
