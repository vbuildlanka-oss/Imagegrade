import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base ("./") keeps the build portable across any static host
// (GitHub Pages project sites, Netlify, Vercel, Cloudflare Pages) without
// needing to know the deploy path ahead of time.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    target: "esnext",
  },
  worker: {
    format: "es",
  },
  optimizeDeps: {
    // Transformers.js ships its own wasm/ort assets; let Vite serve it as-is
    // instead of trying to pre-bundle the large binary dependency.
    exclude: ["@huggingface/transformers"],
  },
});
