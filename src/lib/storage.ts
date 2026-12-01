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

// Vercel's serverless functions have a hard ~4.5MB request body limit that
// isn't configurable away. A phone photo of a statement routinely exceeds
// that, so the browser uploads the raw file directly to Supabase Storage
// using a short-lived signed URL — the file bytes never pass through our
// own server at all. "uploads/<uploadId>/..." is a scratch prefix, separate
// from a statement's final "<statementId>/..." pages, cleaned up once
// processing has copied what it needs out of it.
export async function createSignedUploadUrl(
  userId: string,
  uploadId: string,
  index: number,
  ext: string,
): Promise<{ path: string; token: string }> {
  const admin = createSupabaseAdminClient();
  const path = `${userId}/uploads/${uploadId}/raw-${index}.${ext}`;
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) throw new Error(`Could not create signed upload URL: ${error.message}`);
  return { path, token: data.token };
}

export async function downloadStatementFile(path: string): Promise<Buffer> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error) throw new Error(`Storage download failed: ${error.message}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteRawUploads(userId: string, uploadId: string) {
  const admin = createSupabaseAdminClient();
  const prefix = `${userId}/uploads/${uploadId}`;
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
