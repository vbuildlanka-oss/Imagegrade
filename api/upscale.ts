import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * Serverless proxy to Replicate's Real-ESRGAN (an open-source upscaling model
 * running on GPU hardware). Keeping the call server-side means the API token
 * is never exposed to the browser.
 *
 * Set REPLICATE_API_TOKEN in the deployment's environment variables.
 */

const MODEL = "nightmareai/real-esrgan";
const CREATE_URL = `https://api.replicate.com/v1/models/${MODEL}/predictions`;

// Vercel Hobby functions allow up to 60s; Real-ESRGAN can cold-start slowly.
export const config = { maxDuration: 60 };

interface Prediction {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: string | string[] | null;
  error?: string | null;
  urls?: { get?: string };
}

const TERMINAL = new Set(["succeeded", "failed", "canceled"]);

async function createPrediction(
  token: string,
  input: Record<string, unknown>,
): Promise<Prediction> {
  const res = await fetch(CREATE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      // Block for up to 55s waiting for the result (leaves function headroom).
      Prefer: "wait=55",
    },
    body: JSON.stringify({ input }),
  });

  const data = (await res.json()) as Prediction & { detail?: string };
  if (!res.ok) {
    throw new Error(data.detail || data.error || `Replicate error ${res.status}`);
  }
  return data;
}

async function poll(token: string, url: string): Promise<Prediction> {
  const deadline = Date.now() + 4000; // small budget beyond the blocking wait
  let current: Prediction | null = null;
  while (Date.now() < deadline) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    current = (await res.json()) as Prediction;
    if (TERMINAL.has(current.status)) return current;
    await new Promise((r) => setTimeout(r, 1200));
  }
  return current as Prediction;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    res.status(500).json({
      error:
        "The server is missing REPLICATE_API_TOKEN. Add it in the deployment environment variables.",
    });
    return;
  }

  const body = (req.body ?? {}) as {
    image?: unknown;
    scale?: unknown;
    faceEnhance?: unknown;
  };

  if (typeof body.image !== "string" || !body.image.startsWith("data:image/")) {
    res.status(400).json({ error: "Expected an image as a data URL." });
    return;
  }

  const scaleNum = Number(body.scale);
  const input = {
    image: body.image,
    scale: Number.isFinite(scaleNum) ? Math.min(Math.max(scaleNum, 1), 10) : 4,
    face_enhance: Boolean(body.faceEnhance),
  };

  try {
    let prediction = await createPrediction(token, input);

    if (!TERMINAL.has(prediction.status) && prediction.urls?.get) {
      prediction = await poll(token, prediction.urls.get);
    }

    if (prediction.status === "succeeded") {
      const output = Array.isArray(prediction.output)
        ? prediction.output[0]
        : prediction.output;
      if (!output) {
        res.status(502).json({ error: "The model returned no image." });
        return;
      }
      res.status(200).json({ output, model: MODEL });
      return;
    }

    if (!TERMINAL.has(prediction.status)) {
      // Ran out of time — almost always a cold start on the first request.
      res.status(504).json({
        error:
          "Upscaling is taking longer than expected (the model is warming up). Please try again in a moment.",
      });
      return;
    }

    res.status(502).json({
      error: prediction.error || `Upscaling ${prediction.status}.`,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Upscaling failed.",
    });
  }
}
