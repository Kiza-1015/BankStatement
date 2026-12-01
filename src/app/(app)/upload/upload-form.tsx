"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Upload, FileText, Image as ImageIcon, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } from "@/lib/constants";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const ACCEPTED = ".jpg,.jpeg,.png,.heic,.heif,.pdf";

export function UploadForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFiles((prev) => [...prev, ...Array.from(list)]);
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (files.length === 0) {
      toast.error("Add at least one statement image or PDF.");
      return;
    }
    setIsSubmitting(true);
    try {
      // Files go straight from the browser to Supabase Storage via a
      // signed URL — Vercel's serverless functions have a hard ~4.5MB
      // request body limit, and a phone photo easily exceeds that, so the
      // bytes never pass through our own server at all.
      const beginRes = await fetch("/api/statements/begin-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: files.map((f) => ({ name: f.name, type: f.type, size: f.size })),
        }),
      });
      const beginJson = await beginRes.json();
      if (!beginRes.ok) {
        toast.error(beginJson.error ?? "Upload failed.");
        return;
      }

      const supabase = createSupabaseBrowserClient();
      const { uploadId, bucket, uploads } = beginJson as {
        uploadId: string;
        bucket: string;
        uploads: { index: number; path: string; token: string; type: string; name: string }[];
      };

      await Promise.all(
        uploads.map((u) =>
          supabase.storage.from(bucket).uploadToSignedUrl(u.path, u.token, files[u.index], {
            contentType: files[u.index].type,
          }),
        ),
      );

      const processRes = await fetch("/api/statements/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadId,
          currency,
          files: uploads.map((u) => ({ index: u.index, path: u.path, type: u.type, name: u.name })),
        }),
      });
      const processJson = await processRes.json();

      if (!processRes.ok) {
        toast.error(processJson.error ?? "Upload failed.");
        if (processJson.statementId) router.push(`/statements/${processJson.statementId}`);
        return;
      }

      toast.success("Statement processed. Please verify the extracted details.");
      router.push(`/statements/${processJson.statementId}/review`);
    } catch {
      toast.error("Something went wrong while uploading.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card
        className={`border-2 border-dashed transition-colors ${isDragging ? "border-primary bg-primary/5" : "border-border"}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Upload className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Drag & drop statement files here</p>
            <p className="text-sm text-muted-foreground">
              JPG, PNG, HEIC (iPhone photos), or PDF — multiple pages or images supported
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
            Browse files
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED}
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </CardContent>
      </Card>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, i) => (
            <li key={`${file.name}-${i}`} className="flex items-center gap-3 rounded-md border p-2.5">
              {file.type === "application/pdf" ? (
                <FileText className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ImageIcon className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span className="flex-1 truncate text-sm">{file.name}</span>
              <span className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</span>
              <Button type="button" variant="ghost" size="icon" className="size-6" onClick={() => removeFile(i)}>
                <X className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Label>Statement currency</Label>
          <Select value={currency} onValueChange={(v) => v && setCurrency(v)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleSubmit} disabled={isSubmitting || files.length === 0} size="lg">
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Processing…
            </>
          ) : (
            "Upload & analyze"
          )}
        </Button>
      </div>
    </div>
  );
}
