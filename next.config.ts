import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Disabled: incompatible with route segment `runtime` config and with
  // native addons (tesseract.js/@napi-rs/canvas) used by the OCR pipeline.
  cacheComponents: false,
  // Keep native-addon packages out of the server bundle — their .node
  // binaries are resolved from node_modules at request time instead.
  serverExternalPackages: ["@napi-rs/canvas", "tesseract.js", "pdfjs-dist", "heic-convert", "libheif-js"],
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
