import { UploadForm } from "./upload-form";

export default function UploadPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Upload Statements</h1>
        <p className="text-muted-foreground">
          Upload one or more pages of a credit card statement. We&apos;ll extract the transactions and
          installments automatically — you&apos;ll get a chance to review and correct everything before
          it&apos;s saved.
        </p>
      </div>
      <UploadForm />
    </div>
  );
}
