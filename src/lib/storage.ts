import { createHash } from "crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const BUCKET = process.env.SUPABASE_STATEMENTS_BUCKET || "statements";

export function hashBuffers(buffers: Buffer[]): string {
  const hash = createHash("sha256");
  for (const buf of buffers) hash.update(buf);
  return hash.digest("hex");
}

export async function uploadStatementPage(
  userId: string,
  statementId: string,
  pageNumber: number,
  buffer: Buffer,
  contentType: string,
): Promise<string> {
  const admin = createSupabaseAdminClient();
  const ext = contentType === "application/pdf" ? "pdf" : contentType.split("/")[1] || "bin";
  const path = `${userId}/${statementId}/page-${pageNumber}.${ext}`;

  const { error } = await admin.storage.from(BUCKET).upload(path, buffer, {
    contentType,
    upsert: true,
  });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  return path;
}

export async function deleteStatementFiles(userId: string, statementId: string) {
  const admin = createSupabaseAdminClient();
  const prefix = `${userId}/${statementId}`;
  const { data: files } = await admin.storage.from(BUCKET).list(prefix);
  if (files?.length) {
    await admin.storage.from(BUCKET).remove(files.map((f) => `${prefix}/${f.name}`));
  }
}

export async function getSignedStatementFileUrl(path: string): Promise<string | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 10);
  if (error) return null;
  return data.signedUrl;
}
