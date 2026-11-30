import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Reads the identity middleware already validated for this request (see
 * src/middleware.ts) instead of calling supabase.auth.getUser() again —
 * that call is a network round-trip to Supabase Auth, and doing it once in
 * middleware plus again in every layout and page it wraps was the single
 * biggest contributor to slow navigation.
 */
export async function getCurrentUser(): Promise<{ id: string; email: string }> {
  const h = await headers();
  const id = h.get("x-user-id");
  if (!id) redirect("/login");
  return { id, email: h.get("x-user-email") ?? "" };
}

export async function getCurrentUserId(): Promise<string> {
  return (await getCurrentUser()).id;
}

/** For route handlers and server actions, which should return a 401/error response rather than redirect. */
export async function getCurrentUserOrNull(): Promise<{ id: string; email: string } | null> {
  const h = await headers();
  const id = h.get("x-user-id");
  if (!id) return null;
  return { id, email: h.get("x-user-email") ?? "" };
}
