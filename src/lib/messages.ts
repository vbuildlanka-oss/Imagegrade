// Message contract between the UI thread and the inference Web Worker.

export type DeviceKind = "webgpu" | "wasm";

/** Messages sent from the UI thread to the worker. */
export type WorkerRequest =
  | {
      type: "run";
      /** Unique id so we can correlate responses. */
      jobId: number;
      modelId: string;
      /** Source image bytes. */
      bitmap: ImageBitmap;
      /** Tile size in source pixels; smaller = lower peak memory. */
      tileSize: number;
    }
  | { type: "cancel"; jobId: number };

/** Messages sent from the worker back to the UI thread. */
export type WorkerResponse =
  | { type: "status"; jobId: number; message: string }
  | { type: "device"; jobId: number; device: DeviceKind }
  | {
      type: "download";
      jobId: number;
      /** 0..1 model download progress, or -1 when indeterminate. */
      progress: number;
      file: string;
    }
  | {
      type: "progress";
      jobId: number;
      /** 0..1 tiling progress. */
      progress: number;
      done: number;
      total: number;
    }
  | {
      type: "result";
      jobId: number;
      bitmap: ImageBitmap;
      width: number;
      height: number;
      device: DeviceKind;
      elapsedMs: number;
    }
  | { type: "error"; jobId: number; message: string }
  | { type: "cancelled"; jobId: number };
