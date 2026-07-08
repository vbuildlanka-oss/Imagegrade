export interface UpscaleModel {
  /** Hugging Face repo id (loaded on-demand, then cached in the browser). */
  id: string;
  /** Short label shown in the UI. */
  label: string;
  /** One-line description of the trade-off. */
  description: string;
  /** Upscale factor this model applies. */
  scale: 2 | 4;
  /** Approximate download size, for the UI. */
  sizeLabel: string;
}

/**
 * All models run fully in the browser via Transformers.js (ONNX Runtime Web).
 * They are downloaded once from the Hugging Face CDN and cached locally, so
 * repeat use is offline-capable and costs nothing to host.
 */
export const MODELS: UpscaleModel[] = [
  {
    id: "Xenova/swin2SR-lightweight-x2-64",
    label: "Fast 2x",
    description: "Lightweight model. Lowest memory and fastest — great for large images or low-end devices.",
    scale: 2,
    sizeLabel: "~4 MB",
  },
  {
    id: "Xenova/swin2SR-classical-sr-x2-64",
    label: "Quality 2x",
    description: "Classical super-resolution. Sharper detail at the cost of a bit more compute.",
    scale: 2,
    sizeLabel: "~44 MB",
  },
  {
    id: "Xenova/swin2SR-compressed-sr-x4-48",
    label: "Restore 4x",
    description: "4x upscale tuned for compressed/low-quality images (JPEG artifacts, screenshots).",
    scale: 4,
    sizeLabel: "~44 MB",
  },
];

export const DEFAULT_MODEL_ID = MODELS[0].id;

export function getModel(id: string): UpscaleModel {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}
