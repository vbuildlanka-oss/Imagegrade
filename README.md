# Fable

An AI illustrated story studio. Describe a premise, choose a genre and art
style, and Fable writes an original short story and illustrates every scene —
then presents it as a page-turn storybook you can read, restyle, download, and
share.

Everything runs in the browser using **free, open models with no API keys**, so
it deploys as a static site with no backend and no running costs. Built as a
showcase project for **vbuild**.

## How it works

Fable calls [Pollinations](https://pollinations.ai), a free open-source
generative API, entirely from the client:

- **Story text** — an open LLM (GPT-OSS 20B) returns a structured story
  (title + scenes, each with narration and an image prompt) as strict JSON.
- **Illustrations** — the Flux image model renders each scene from its prompt;
  images are just URLs, so they stream in as you read.

Both endpoints are called directly from the browser (they send permissive CORS
headers), so there is no server to run or key to manage.

### Features

- Genre and art-style presets, aspect ratio, and story length (3–6 scenes).
- Page-turn storybook reader with a cover page and keyboard navigation.
- **Restyle live** — switch art style and every illustration re-renders; the
  text stays the same.
- **Reroll** any illustration (new seed) or **download** it.
- **Share links** — the whole storybook is encoded into the URL and
  reconstructed client-side (illustrations are seeded, so they come back the
  same).
- A local **shelf** of your recent stories (saved in the browser).

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build into dist/
npm run preview  # preview the production build
```

Requires Node 18+.

## Deployment

The build is a static site with a relative base path, so it works on any host
with no configuration:

- **Vercel** — import the repo (Vite preset auto-detected via `vercel.json`).
- **GitHub Pages** — the workflow at `.github/workflows/deploy.yml` deploys on
  push to `main` (enable Pages → "GitHub Actions").
- **Netlify / Cloudflare Pages** — build `npm run build`, publish `dist`.

No environment variables or API keys are required.

## Notes

- Free models run on shared infrastructure, so generation can occasionally be
  slow or rate-limited; the app retries text generation automatically and shows
  a placeholder while each illustration renders.
- Story text generation typically takes 10–30 seconds depending on length.

## Tech stack

- React + TypeScript + Vite
- Pollinations (GPT-OSS text + Flux images) — free, open, no key
