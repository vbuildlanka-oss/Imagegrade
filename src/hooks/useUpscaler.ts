import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DeviceKind,
  WorkerRequest,
  WorkerResponse,
} from "../lib/messages";

export type UpscaleStatus =
  | "idle"
  | "loading-model"
  | "processing"
  | "done"
  | "error";

export interface UpscaleResult {
  url: string;
  width: number;
  height: number;
  elapsedMs: number;
  device: DeviceKind;
}

interface UpscalerState {
  status: UpscaleStatus;
  statusMessage: string;
  device: DeviceKind | null;
  /** Model download progress, 0..1, or null when not downloading. */
  downloadProgress: number | null;
  downloadFile: string;
  /** Tiling progress, 0..1. */
  tileProgress: number;
  tilesDone: number;
  tilesTotal: number;
  result: UpscaleResult | null;
  error: string | null;
}

const initialState: UpscalerState = {
  status: "idle",
  statusMessage: "",
  device: null,
  downloadProgress: null,
  downloadFile: "",
  tileProgress: 0,
  tilesDone: 0,
  tilesTotal: 0,
  result: null,
  error: null,
};

async function bitmapToUrl(bitmap: ImageBitmap): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("Could not encode the upscaled image.");
  return URL.createObjectURL(blob);
}

export function useUpscaler() {
  const workerRef = useRef<Worker | null>(null);
  const jobIdRef = useRef(0);
  const lastUrlRef = useRef<string | null>(null);
  const [state, setState] = useState<UpscalerState>(initialState);

  useEffect(() => {
    const worker = new Worker(
      new URL("../worker/upscaler.worker.ts", import.meta.url),
      { type: "module" },
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      // Ignore stale messages from superseded jobs.
      if (msg.jobId !== jobIdRef.current) return;

      switch (msg.type) {
        case "status":
          setState((s) => ({ ...s, statusMessage: msg.message }));
          break;
        case "device":
          setState((s) => ({ ...s, device: msg.device }));
          break;
        case "download":
          setState((s) => ({
            ...s,
            status: "loading-model",
            statusMessage: "Downloading model (one time)",
            downloadProgress: msg.progress >= 0 ? msg.progress : null,
            downloadFile: msg.file,
          }));
          break;
        case "progress":
          setState((s) => ({
            ...s,
            status: "processing",
            downloadProgress: null,
            tileProgress: msg.progress,
            tilesDone: msg.done,
            tilesTotal: msg.total,
          }));
          break;
        case "result":
          void bitmapToUrl(msg.bitmap).then((url) => {
            if (lastUrlRef.current) URL.revokeObjectURL(lastUrlRef.current);
            lastUrlRef.current = url;
            setState((s) => ({
              ...s,
              status: "done",
              statusMessage: "",
              result: {
                url,
                width: msg.width,
                height: msg.height,
                elapsedMs: msg.elapsedMs,
                device: msg.device,
              },
            }));
          });
          break;
        case "error":
          setState((s) => ({
            ...s,
            status: "error",
            error: msg.message,
          }));
          break;
        case "cancelled":
          setState((s) => ({ ...s, status: "idle", statusMessage: "" }));
          break;
      }
    };

    return () => {
      worker.terminate();
      if (lastUrlRef.current) URL.revokeObjectURL(lastUrlRef.current);
    };
  }, []);

  const run = useCallback(
    async (file: File | Blob, modelId: string, tileSize = 256) => {
      const worker = workerRef.current;
      if (!worker) return;

      const jobId = ++jobIdRef.current;
      setState({
        ...initialState,
        status: "loading-model",
        statusMessage: "Preparing",
      });

      const bitmap = await createImageBitmap(file);
      const request: WorkerRequest = {
        type: "run",
        jobId,
        modelId,
        bitmap,
        tileSize,
      };
      worker.postMessage(request, [bitmap]);
    },
    [],
  );

  const cancel = useCallback(() => {
    const worker = workerRef.current;
    if (!worker) return;
    worker.postMessage({
      type: "cancel",
      jobId: jobIdRef.current,
    } satisfies WorkerRequest);
    setState((s) => ({ ...s, status: "idle", statusMessage: "" }));
  }, []);

  const reset = useCallback(() => {
    jobIdRef.current++;
    if (lastUrlRef.current) {
      URL.revokeObjectURL(lastUrlRef.current);
      lastUrlRef.current = null;
    }
    setState(initialState);
  }, []);

  return { ...state, run, cancel, reset };
}
