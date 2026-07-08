/// <reference lib="webworker" />
import {
  pipeline,
  env,
  RawImage,
  type ImageToImagePipeline,
} from "@huggingface/transformers";

interface PipelineOptions {
  device?: "webgpu" | "wasm";
  dtype?: "fp32" | "fp16" | "q8" | "q4";
  progress_callback?: (progress: unknown) => void;
}

// The typed `pipeline` overloads generate a union that is too large for the
// compiler to represent once options are supplied, so we wrap it with a
// narrow signature that returns the concrete pipeline type we use.
const createPipeline = pipeline as unknown as (
  task: "image-to-image",
  model: string,
  options: PipelineOptions,
) => Promise<ImageToImagePipeline>;
import type {
  DeviceKind,
  WorkerRequest,
  WorkerResponse,
} from "../lib/messages";

// We always fetch models from the Hugging Face CDN (then the browser caches
// them). Disabling local model lookups avoids spurious 404 requests.
env.allowLocalModels = false;

/** Overlap (in source pixels) added around each tile to hide seams. */
const TILE_OVERLAP = 16;

interface LoadedPipeline {
  pipe: ImageToImagePipeline;
  device: DeviceKind;
}

const pipelineCache = new Map<string, Promise<LoadedPipeline>>();
const cancelled = new Set<number>();

function post(message: WorkerResponse, transfer?: Transferable[]) {
  (self as unknown as Worker).postMessage(message, transfer ?? []);
}

self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (data.type === "cancel") {
    cancelled.add(data.jobId);
    return;
  }
  if (data.type === "run") {
    void runJob(data);
  }
});

async function getPipeline(
  modelId: string,
  jobId: number,
): Promise<LoadedPipeline> {
  const cached = pipelineCache.get(modelId);
  if (cached) return cached;

  const promise = (async (): Promise<LoadedPipeline> => {
    const progress_callback = (progress: unknown) => {
      const p = progress as {
        status?: string;
        file?: string;
        progress?: number;
      };
      if (p.status === "progress") {
        let progress = -1;
        if (typeof p.progress === "number" && !Number.isNaN(p.progress)) {
          // Some versions report 0..100, others 0..1 — normalise to 0..1.
          progress = p.progress > 1 ? p.progress / 100 : p.progress;
        }
        post({
          type: "download",
          jobId,
          progress,
          file: p.file ?? "",
        });
      }
    };

    // Prefer WebGPU for speed/efficiency; fall back to WASM everywhere else.
    const hasWebGPU =
      typeof navigator !== "undefined" && "gpu" in navigator;

    if (hasWebGPU) {
      try {
        const pipe = await createPipeline("image-to-image", modelId, {
          device: "webgpu",
          dtype: "fp32",
          progress_callback,
        });
        return { pipe, device: "webgpu" };
      } catch {
        // WebGPU can be present but fail to initialise (e.g. no adapter).
        // Silently fall back to the WASM backend below.
      }
    }

    const pipe = await createPipeline("image-to-image", modelId, {
      device: "wasm",
      dtype: "fp32",
      progress_callback,
    });
    return { pipe, device: "wasm" };
  })();

  pipelineCache.set(modelId, promise);
  try {
    return await promise;
  } catch (err) {
    // Don't cache a failed load so the next attempt can retry.
    pipelineCache.delete(modelId);
    throw err;
  }
}

interface Tile {
  /** Content region (source px). */
  cx: number;
  cy: number;
  cw: number;
  ch: number;
  /** Padded region including overlap (source px). */
  px: number;
  py: number;
  pw: number;
  ph: number;
}

function planTiles(width: number, height: number, tile: number): Tile[] {
  const tiles: Tile[] = [];
  for (let cy = 0; cy < height; cy += tile) {
    for (let cx = 0; cx < width; cx += tile) {
      const cw = Math.min(tile, width - cx);
      const ch = Math.min(tile, height - cy);
      const px = Math.max(0, cx - TILE_OVERLAP);
      const py = Math.max(0, cy - TILE_OVERLAP);
      const pw = Math.min(width, cx + cw + TILE_OVERLAP) - px;
      const ph = Math.min(height, cy + ch + TILE_OVERLAP) - py;
      tiles.push({ cx, cy, cw, ch, px, py, pw, ph });
    }
  }
  return tiles;
}

async function runJob(req: Extract<WorkerRequest, { type: "run" }>) {
  const { jobId, modelId, bitmap, tileSize } = req;
  cancelled.delete(jobId);
  const started = performance.now();

  try {
    post({ type: "status", jobId, message: "Loading model" });
    const { pipe, device } = await getPipeline(modelId, jobId);
    post({ type: "device", jobId, device });

    if (cancelled.has(jobId)) {
      post({ type: "cancelled", jobId });
      bitmap.close();
      return;
    }

    // Draw the source image onto an OffscreenCanvas so we can read tiles.
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const srcCanvas = new OffscreenCanvas(srcW, srcH);
    const srcCtx = srcCanvas.getContext("2d", {
      willReadFrequently: true,
    }) as OffscreenCanvasRenderingContext2D;
    srcCtx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const tiles = planTiles(srcW, srcH, tileSize);
    post({
      type: "status",
      jobId,
      message:
        tiles.length > 1
          ? `Upscaling ${tiles.length} tiles`
          : "Upscaling image",
    });

    let destCtx: OffscreenCanvasRenderingContext2D | null = null;
    let destCanvas: OffscreenCanvas | null = null;
    let scale = 0;

    for (let i = 0; i < tiles.length; i++) {
      if (cancelled.has(jobId)) {
        post({ type: "cancelled", jobId });
        return;
      }
      const t = tiles[i];

      // Extract the padded tile as an RGB RawImage.
      const tileData = srcCtx.getImageData(t.px, t.py, t.pw, t.ph);
      const input = new RawImage(
        new Uint8ClampedArray(tileData.data),
        t.pw,
        t.ph,
        4,
      ).rgb();

      const output = (await pipe(input)) as RawImage;

      if (scale === 0) {
        scale = Math.round(output.width / t.pw);
        destCanvas = new OffscreenCanvas(srcW * scale, srcH * scale);
        destCtx = destCanvas.getContext(
          "2d",
        ) as OffscreenCanvasRenderingContext2D;
      }

      // Convert model output to ImageData and blit only the (seam-free)
      // content region into the destination canvas.
      const rgba = output.rgba();
      const outImage = new ImageData(
        new Uint8ClampedArray(rgba.data),
        output.width,
        output.height,
      );
      const sx = (t.cx - t.px) * scale;
      const sy = (t.cy - t.py) * scale;
      const sw = t.cw * scale;
      const sh = t.ch * scale;
      destCtx!.putImageData(outImage, t.px * scale, t.py * scale, sx, sy, sw, sh);

      post({
        type: "progress",
        jobId,
        progress: (i + 1) / tiles.length,
        done: i + 1,
        total: tiles.length,
      });

      // Yield so cancel messages can be processed between tiles.
      await new Promise((r) => setTimeout(r, 0));
    }

    if (!destCanvas) {
      throw new Error("No image data was produced.");
    }

    const resultBitmap = destCanvas.transferToImageBitmap();
    post(
      {
        type: "result",
        jobId,
        bitmap: resultBitmap,
        width: destCanvas.width,
        height: destCanvas.height,
        device,
        elapsedMs: performance.now() - started,
      },
      [resultBitmap],
    );
  } catch (err) {
    if (cancelled.has(jobId)) {
      post({ type: "cancelled", jobId });
      return;
    }
    post({
      type: "error",
      jobId,
      message: err instanceof Error ? err.message : String(err),
    });
  } finally {
    cancelled.delete(jobId);
  }
}
