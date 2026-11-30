const HEIC_EXTENSIONS = /\.(heic|heif)$/i;
const HEIC_MIME_TYPES = new Set(["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"]);

/** iOS often sends HEIC photos with an empty or generic MIME type — fall back to the filename. */
export function isHeicFile(mimeType: string, filename: string): boolean {
  return HEIC_MIME_TYPES.has(mimeType.toLowerCase()) || HEIC_EXTENSIONS.test(filename);
}

/** Converts a HEIC/HEIF buffer to JPEG so the rest of the pipeline never has to deal with the format. */
export async function convertHeicToJpeg(buffer: Buffer): Promise<Buffer> {
  const convert = (await import("heic-convert")).default;
  const output = await convert({ buffer, format: "JPEG", quality: 0.92 });
  return Buffer.from(output);
}
