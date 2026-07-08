import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base keeps the build portable across any static host
// (Vercel, GitHub Pages project sites, Netlify, Cloudflare Pages).
export default defineConfig({
  base: "./",
  plugins: [react()],
});
