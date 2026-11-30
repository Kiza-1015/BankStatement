"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export async function updateCurrencyAction(_prevState: unknown, formData: FormData) {
  const user = await getCurrentUserOrNull();
  if (!user) return { error: "Not signed in." };

  const currency = String(formData.get("currency") ?? "LKR");

  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: { currency },
    create: { userId: user.id, currency },
  });

  revalidatePath("/settings");
  return { success: true };
}
