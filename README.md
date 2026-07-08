# ImageGrade

An AI-powered image upscaler that runs entirely in the browser. There is no
backend, no GPU server, and no API keys — the model runs on the visitor's
device, so the app can be hosted for free on any static host.

Built as a showcase project for **vbuild**.

## How it works

ImageGrade uses [Transformers.js](https://huggingface.co/docs/transformers.js)
(ONNX Runtime Web) to run [Swin2SR](https://github.com/mv-lab/swin2sr)
super-resolution models directly in the browser:

- **WebGPU** acceleration when available, with an automatic fallback to
  **WASM (CPU)** so it works on any modern browser.
- The inference runs in a **Web Worker**, keeping the interface responsive.
- Images are processed in **overlapping tiles**, so peak memory stays flat
  regardless of image size — large photos work on modest devices.
- Models download once (a few MB) from the Hugging Face CDN and are then
  cached by the browser for offline reuse.

Because everything runs client-side, the server only serves static files.

## Models

| Model | Scale | Notes |
| ----- | ----- | ----- |
| Fast 2x (`swin2SR-lightweight-x2-64`) | 2x | Lowest memory, fastest. Default. |
| Quality 2x (`swin2SR-classical-sr-x2-64`) | 2x | Sharper detail, more compute. |
| Restore 4x (`swin2SR-compressed-sr-x4-48`) | 4x | Tuned for compressed/low-quality images. |

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build into dist/
npm run preview  # preview the production build
```

Requires Node 18+.

## Verification

Two scripts validate the core behaviour without a browser:

```bash
npm run verify
```

- `scripts/verify.mjs` — downloads the lightweight model and confirms a real
  2x upscale of a generated image.
- `scripts/verify-tiling.mjs` — checks the tiling math so every output pixel is
  written exactly once (no seams or gaps) across a range of sizes and scales.

## Deployment

The build is a static site with a relative base path, so it works on any host:

- **GitHub Pages** — the included workflow at `.github/workflows/deploy.yml`
  builds and deploys on every push to `main` (enable Pages → "GitHub Actions"
  in the repository settings).
- **Netlify / Vercel / Cloudflare Pages** — build command `npm run build`,
  publish directory `dist`.

## Tech stack

- React + TypeScript + Vite
- Transformers.js / ONNX Runtime Web (WebGPU + WASM)
- Swin2SR super-resolution models

## Browser support

A WebGPU-capable browser (recent Chrome, Edge, or Safari) gives the best
performance. Other modern browsers fall back to the WASM backend automatically.
