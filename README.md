# Credit Card Statement Analyzer

Upload a credit card statement (image or PDF), review the automatically extracted
transactions and installment plans, then track monthly commitments, spending and
forecasts across statements.

This is phase 1 of the full spec: upload → OCR/extraction → verification →
Monthly Payment Summary (Function 1) and Installment Breakdown (Function 3),
plus working first passes at the Installment Tracker, Transaction History,
Spending Analysis, Payment Forecast and Payment Planner pages. Statement
Comparison is stubbed as "planned" — it needs more than one verified statement
to be meaningful.

## Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- PostgreSQL via Prisma, hosted on Supabase
- Supabase Auth (email/password) + private Supabase Storage for uploaded files
- Extraction: `pdfjs-dist` reads a PDF's text layer directly when present;
  `tesseract.js` (local OCR, no external API) runs on scanned pages and images
- Rule-based parsing (regex + keyword heuristics) turns OCR/text into
  transactions, installment plans and summary figures — this is inherently
  imperfect across different bank layouts, which is exactly what the
  verification screen is for

## One-time setup

Already done for this project (Supabase project `BankStatement`, API keys in
`.env.local`, connection strings in `.env`, the private `statements` bucket,
and the initial `prisma migrate dev`). If you ever need to redo this on a
fresh Supabase project:

1. **Install dependencies**: `npm install`
2. **Create a free Supabase project** at [supabase.com](https://supabase.com).
3. **Database connection** — in `.env`, set `DATABASE_URL` and `DIRECT_URL`
   from *Settings → Database → Connect → Direct connection string*. On
   networks without IPv6 (most home/mobile networks), use the **Session
   pooler** connection for both — the Transaction pooler requires IPv6 on
   some projects and will hang instead of failing fast.
4. **API credentials** — in `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the "Publishable key") and
   `SUPABASE_SERVICE_ROLE_KEY` (the "Secret key") from *Settings → API Keys*.
5. **Create the storage bucket** — a **private** bucket named `statements` in
   Supabase Storage (or set `SUPABASE_STATEMENTS_BUCKET` to whatever name you
   used).
6. **Push the schema**: `npx prisma migrate dev --name init`
7. **Email confirmation** is on by default — a new sign-up must click the
   confirmation link in their email before they can sign in. Turn it off
   under *Authentication → Providers → Email* only if you want local signups
   to log in immediately.

**Run the app**:

```bash
npm run dev
```

Visit `http://localhost:3000`, create an account, confirm it via the email
Supabase sends, then sign in and upload a statement.

## Deploying to Vercel

1. Push this repo to GitHub, then import it in Vercel.
2. In the Vercel project's **Environment Variables**, add everything currently
   in `.env` and `.env.local` (`DATABASE_URL`, `DIRECT_URL`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STATEMENTS_BUCKET`) — Vercel doesn't
   read local `.env*` files from the repo.
3. **Serverless function timeout**: the upload route is set to
   `maxDuration = 120` seconds, but Vercel caps this per plan — **60s on
   Hobby**, up to 300s+ on Pro/Enterprise. OCR on a multi-page scanned
   statement can take longer than 60s; on Hobby, prefer PDFs with a real text
   layer (instant, no OCR) over scanned photos, or upload fewer pages at a
   time, until you're on a plan with a higher limit.
4. Native dependencies (`@napi-rs/canvas`, `tesseract.js-core`) ship
   prebuilt binaries per platform and Vercel runs its own `npm install` on
   Linux at build time, so no extra config is needed for them.
5. Tesseract's language model is cached to `/tmp` at runtime (see
   `src/lib/extraction/ocr.ts`) since Vercel's filesystem is read-only outside
   `/tmp` — this is already handled, just noted here in case OCR ever needs
   debugging in production.

## Notes on the extraction pipeline

- HEIC/HEIF photos (the default format for iPhone camera shots) are detected
  even when the browser reports a generic or empty MIME type, and are
  converted to JPEG server-side (`src/lib/extraction/heic.ts`, via
  `heic-convert`/`libheif-js` — pure JS/WASM, no native/system dependency)
  before OCR and storage.

- Nothing is invented: a figure the parser can't find is left blank (shown as
  "—"), never guessed. The verification screen is where you fill gaps or fix
  mistakes before anything is saved as final.
- Installment plans are detected by merchant "paid/total" counters (e.g.
  `6/40`) and common installment-scheme keywords. Different banks format this
  differently, so always check the Installment Plans table on the review
  screen.
- The Installment Tracker, Payment Forecast and Payment Planner pages
  deduplicate installment plans across statements by merchant name (there's no
  explicit "this installment continues from last month's statement" link yet)
  — if two unrelated plans happen to share a merchant name, they'll be treated
  as one. Linking plans to a `CreditCardAccount` explicitly would remove this
  assumption; that account-linking UI isn't built yet.
- The full pipeline (upload → PDF text extraction → parsing → verification →
  save) was tested end-to-end with a synthetic sample statement. Real bank
  PDFs vary a lot in layout, so expect the regex-based parser in
  `src/lib/extraction/` to need tuning against your actual statements —
  that's what the verification screen's edit/add/delete controls are for.

## Known gaps (left for a follow-up phase)

- Statement Comparison (Function 8) is a placeholder page.
- No PDF/Excel/CSV export yet.
- No background job queue — OCR/extraction runs synchronously during upload,
  so very large multi-page statements may take a while.
