"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/db/prisma";

export async function updateCurrencyAction(_prevState: unknown, formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Not signed in." };

  const currency = String(formData.get("currency") ?? "LKR");

  await prisma.userPreference.upsert({
    where: { userId: data.user.id },
    update: { currency },
    create: { userId: data.user.id, currency },
  });

  revalidatePath("/settings");
  return { success: true };
}
