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
    // tesseract.js's worker-thread script does `require('..')` to reach a
    // sibling file (src/worker-script/index.js) — Next's static tracer
    // doesn't recognize that as a reachable import and silently drops the
    // file, which crashes the whole function at runtime with "Cannot find
    // module '..'" the moment OCR starts (not a timeout — the process dies
    // immediately and Vercel's gateway reports it as one once the
    // invocation never responds). Forcing the whole package — and every one
    // of its own direct dependencies, which the tracer has the exact same
    // blind spot for — in sidesteps the tracer's static analysis gap
    // entirely, rather than fixing these one crash at a time.
    "/**": [
      "./src/lib/extraction/tessdata/**",
      "./node_modules/tesseract.js/**",
      "./node_modules/tesseract.js-core/**",
      "./node_modules/bmp-js/**",
      "./node_modules/idb-keyval/**",
      "./node_modules/is-url/**",
      "./node_modules/node-fetch/**",
      "./node_modules/regenerator-runtime/**",
      "./node_modules/wasm-feature-detect/**",
      "./node_modules/zlibjs/**",
    ],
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
