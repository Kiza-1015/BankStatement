import { prisma } from "@/lib/db/prisma";

/** Mirrors a Supabase auth user into our application-data table, creating it on first sight. */
export async function ensureAppUser(id: string, email: string) {
  return prisma.user.upsert({
    where: { id },
    update: { email },
    create: {
      id,
      email,
      preference: { create: {} },
    },
  });
}
