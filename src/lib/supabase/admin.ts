import { createClient } from "@supabase/supabase-js";

// Service-role client: bypasses Row Level Security. Server-only — never
// import this from a Client Component, and never expose the key to the
// browser. Used for storage operations on the private statements bucket.
export function createSupabaseAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}
