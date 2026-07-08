# ImageGrade

An AI-powered image upscaler with **two interchangeable engines**:

- **Cloud** — GPU-accelerated [Real-ESRGAN](https://replicate.com/nightmareai/real-esrgan)
  (an open-source model) via a serverless proxy. The fastest option and the
  best quality on photos.
- **On-device** — [Swin2SR](https://github.com/mv-lab/swin2sr) running fully in
  the browser with [Transformers.js](https://huggingface.co/docs/transformers.js).
  No backend, no API key, works offline once the model is cached.

Pick the engine with a toggle in the UI. Built as a showcase project for **vbuild**.

## How it works

### Cloud engine (Real-ESRGAN)

A small [Vercel serverless function](api/upscale.ts) proxies the request to
Replicate, which runs the open-source Real-ESRGAN model on GPU hardware:

- The API token stays **server-side** — it is never exposed to the browser.
- Uses Replicate's synchronous API (`Prefer: wait`) with a short polling
  fallback, so most images return in a single request.
- Options for **2x/4x** scale and optional **face enhancement** (GFPGAN).

This engine needs the deployed function plus a `REPLICATE_API_TOKEN`
environment variable.

### On-device engine (Swin2SR)

Runs entirely client-side via Transformers.js (ONNX Runtime Web):

- **WebGPU** acceleration with an automatic fallback to **WASM (CPU)**.
- Inference runs in a **Web Worker**, keeping the interface responsive.
- Images are processed in **overlapping tiles**, so peak memory stays flat
  regardless of image size — large photos work on modest devices.
- Models download once (a few MB) from the Hugging Face CDN, then are cached by
  the browser for offline reuse.

On-device models:

| Model | Scale | Notes |
| ----- | ----- | ----- |
| Fast 2x (`swin2SR-lightweight-x2-64`) | 2x | Lowest memory, fastest. Default. |
| Quality 2x (`swin2SR-classical-sr-x2-64`) | 2x | Sharper detail, more compute. |
| Restore 4x (`swin2SR-compressed-sr-x4-48`) | 4x | Tuned for compressed/low-quality images. |

## Getting started

```bash
npm install
npm run dev      # frontend only (on-device engine works; cloud engine needs the function)
npm run build    # production build into dist/
npm run preview  # preview the production build
```

Requires Node 18+ (Node 20 recommended).

To run the **cloud engine locally**, use the Vercel CLI so the serverless
function is served too:

```bash
npm i -g vercel
cp .env.example .env            # then set REPLICATE_API_TOKEN
vercel dev                      # serves the app + /api/upscale
```

## Verification

Runs without a browser or a real API token:

```bash
npm run verify
```

- `scripts/verify.mjs` — downloads the lightweight model and confirms a real
  2x upscale of a generated image.
- `scripts/verify-tiling.mjs` — checks the tiling math so every output pixel is
  written exactly once (no seams or gaps) across a range of sizes and scales.
- `scripts/verify-api.ts` — exercises the serverless handler's Replicate flow
  (success, polling, and error paths) with a mocked `fetch`.

Type-check the serverless function with `npm run typecheck:api`.

## Deployment

### Vercel (recommended — supports both engines)

1. Import the repo at [vercel.com](https://vercel.com). The Vite preset is
   auto-detected (see `vercel.json`).
2. Add an environment variable **`REPLICATE_API_TOKEN`**
   ([create one here](https://replicate.com/account/api-tokens)) so the cloud
   engine works.
3. Deploy. The static site is served from the CDN and `/api/upscale` runs as a
   serverless function.

Without the token, the app still works — just use the on-device engine.

### Static-only hosts (on-device engine only)

The build has a relative base path, so it works on any static host. The cloud
engine will be unavailable (no serverless function), but on-device upscaling
works everywhere:

- **GitHub Pages** — workflow at `.github/workflows/deploy.yml` (enable Pages →
  "GitHub Actions").
- **Netlify / Cloudflare Pages** — build `npm run build`, publish `dist`.

## Tech stack

- React + TypeScript + Vite
- Cloud: Vercel serverless function → Replicate → Real-ESRGAN (GPU)
- On-device: Transformers.js / ONNX Runtime Web (WebGPU + WASM), Swin2SR

## Browser support

For the on-device engine, a WebGPU-capable browser (recent Chrome, Edge, or
Safari) gives the best performance; others fall back to WASM automatically. The
cloud engine works in any browser.
</content>
