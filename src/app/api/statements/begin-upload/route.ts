import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { createSignedUploadUrl } from "@/lib/storage";
import { isHeicFile } from "@/lib/extraction/heic";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
]);
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 10;

interface RequestedFile {
  name: string;
  type: string;
  size: number;
}

function extensionFor(type: string, name: string): string {
  if (type === "application/pdf") return "pdf";
  if (isHeicFile(type, name)) return "heic";
  const fromType = type.split("/")[1];
  if (fromType) return fromType;
  const fromName = name.split(".").pop();
  return fromName || "bin";
}

export async function POST(request: Request) {
  const user = await getCurrentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const files = Array.isArray(body?.files) ? (body.files as RequestedFile[]) : [];

  if (files.length === 0) {
    return NextResponse.json({ error: "No files were uploaded." }, { status: 400 });
  }
  if (files.length > MAX_FILES) {
    return NextResponse.json({ error: `Up to ${MAX_FILES} files per statement.` }, { status: 400 });
  }
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type) && !isHeicFile(file.type, file.name)) {
      return NextResponse.json({ error: `Unsupported file type: ${file.type || file.name}` }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: `${file.name} is larger than 20MB.` }, { status: 400 });
    }
  }

  const uploadId = randomUUID();
  const uploads = await Promise.all(
    files.map(async (file, index) => {
      const ext = extensionFor(file.type, file.name);
      const { path, token } = await createSignedUploadUrl(user.id, uploadId, index, ext);
      return { index, path, token, type: file.type, name: file.name };
    }),
  );

  return NextResponse.json({
    uploadId,
    bucket: process.env.SUPABASE_STATEMENTS_BUCKET || "statements",
    uploads,
  });
}
