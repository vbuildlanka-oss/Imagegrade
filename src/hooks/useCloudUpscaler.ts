import { useCallback, useRef, useState } from "react";

export type CloudStatus = "idle" | "uploading" | "processing" | "done" | "error";

export interface CloudResult {
  url: string;
  width: number;
  height: number;
  elapsedMs: number;
  model: string;
}

export interface CloudOptions {
  scale: number;
  faceEnhance: boolean;
}

interface CloudState {
  status: CloudStatus;
  statusMessage: string;
  result: CloudResult | null;
  error: string | null;
}

const initial: CloudState = {
  status: "idle",
  statusMessage: "",
  result: null,
  error: null,
};

function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read the image file."));
    reader.readAsDataURL(file);
  });
}

function loadDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}

export function useCloudUpscaler() {
  const [state, setState] = useState<CloudState>(initial);
  const jobRef = useRef(0);

  const run = useCallback(async (file: File | Blob, options: CloudOptions) => {
    const job = ++jobRef.current;
    const started = performance.now();
    setState({
      status: "uploading",
      statusMessage: "Preparing image",
      result: null,
      error: null,
    });

    try {
      const dataUrl = await fileToDataUrl(file);
      if (jobRef.current !== job) return;

      setState((s) => ({
        ...s,
        status: "processing",
        statusMessage: "Upscaling on GPU",
      }));

      const res = await fetch("/api/upscale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: dataUrl,
          scale: options.scale,
          faceEnhance: options.faceEnhance,
        }),
      });

      // The endpoint only exists on a deployment with the function (e.g.
      // Vercel). On a plain static host or `vite` dev it won't be there.
      if (res.status === 404) {
        throw new Error(
          "The cloud API endpoint was not found. This engine needs the deployed serverless function (run `vercel dev` locally, or deploy to Vercel).",
        );
      }

      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          "Unexpected response from the server. Is the /api/upscale function deployed?",
        );
      }

      const data = (await res.json()) as {
        output?: string;
        model?: string;
        error?: string;
      };
      if (jobRef.current !== job) return;

      if (!res.ok || !data.output) {
        throw new Error(data.error || `Request failed (${res.status}).`);
      }

      const dims = await loadDimensions(data.output);
      if (jobRef.current !== job) return;

      setState({
        status: "done",
        statusMessage: "",
        error: null,
        result: {
          url: data.output,
          width: dims.width,
          height: dims.height,
          elapsedMs: performance.now() - started,
          model: data.model ?? "Real-ESRGAN",
        },
      });
    } catch (err) {
      if (jobRef.current !== job) return;
      setState({
        status: "error",
        statusMessage: "",
        result: null,
        error: err instanceof Error ? err.message : "Upscaling failed.",
      });
    }
  }, []);

  const reset = useCallback(() => {
    jobRef.current++;
    setState(initial);
  }, []);

  return { ...state, run, reset };
}
