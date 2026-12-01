import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Disabled: incompatible with route segment `runtime` config and with
  // native addons (tesseract.js/@napi-rs/canvas) used by the OCR pipeline.
  cacheComponents: false,
  // Keep native-addon packages out of the server bundle — their .node
  // binaries are resolved from node_modules at request time instead.
  serverExternalPackages: ["@napi-rs/canvas", "tesseract.js", "pdfjs-dist", "heic-convert", "libheif-js"],
  // tesseract.js reads this file via a dynamically-constructed path
  // (src/lib/extraction/ocr.ts), which Next's automatic file tracing can't
  // detect — without this, the file is silently left out of the deployed
  // function, and tesseract falls back to downloading it from a CDN on
  // every cold start instead (slow, and a real failure point on Vercel's
  // per-invocation-fresh filesystem).
  outputFileTracingIncludes: {
    "/**": ["./src/lib/extraction/tessdata/**"],
  },
  experimental: {
    // Default is 10mb: a phone photo of a statement, or several pages,
    // easily exceeds that and the request gets silently truncated
    // mid-multipart-body, breaking upload parsing entirely. Raised to
    // comfortably fit multiple pages at the per-file 20MB cap enforced in
    // the upload route itself.
    proxyClientMaxBodySize: "60mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
