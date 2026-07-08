import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dropzone } from "./components/Dropzone";
import { ModelPicker } from "./components/ModelPicker";
import { Progress } from "./components/Progress";
import { CompareSlider } from "./components/CompareSlider";
import { DEFAULT_MODEL_ID, getModel } from "./lib/models";
import { useUpscaler } from "./hooks/useUpscaler";

interface SourceImage {
  file: File;
  url: string;
  width: number;
  height: number;
}

const TILE_OPTIONS = [
  { label: "Low", value: 128, hint: "Least memory" },
  { label: "Balanced", value: 256, hint: "Recommended" },
  { label: "Fast", value: 384, hint: "Fewer tiles" },
];

function formatBytes(px: number): string {
  if (px >= 1_000_000) return `${(px / 1_000_000).toFixed(1)} MP`;
  return `${(px / 1000).toFixed(0)} K`;
}

export function App() {
  const [source, setSource] = useState<SourceImage | null>(null);
  const [modelId, setModelId] = useState(DEFAULT_MODEL_ID);
  const [tileSize, setTileSize] = useState(256);
  const sourceUrlRef = useRef<string | null>(null);

  const upscaler = useUpscaler();
  const busy =
    upscaler.status === "loading-model" || upscaler.status === "processing";

  const setImage = useCallback(
    (file: File) => {
      upscaler.reset();
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      const img = new Image();
      img.onload = () => {
        setSource({ file, url, width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = url;
    },
    [upscaler],
  );

  useEffect(() => {
    return () => {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    };
  }, []);

  const model = useMemo(() => getModel(modelId), [modelId]);

  const estimated = useMemo(() => {
    if (!source) return null;
    return {
      w: source.width * model.scale,
      h: source.height * model.scale,
    };
  }, [source, model]);

  const clearImage = useCallback(() => {
    upscaler.reset();
    if (sourceUrlRef.current) {
      URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = null;
    }
    setSource(null);
  }, [upscaler]);

  const handleUpscale = useCallback(() => {
    if (!source) return;
    void upscaler.run(source.file, modelId, tileSize);
  }, [source, modelId, tileSize, upscaler]);

  const downloadName = useMemo(() => {
    if (!source) return "upscaled.png";
    const base = source.file.name.replace(/\.[^.]+$/, "");
    return `${base}_${model.scale}x.png`;
  }, [source, model]);

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img className="brand-logo" src="./favicon.svg" alt="" width="34" height="34" />
          <div>
            <h1 className="brand-name">ImageGrade</h1>
            <p className="brand-tag">AI image upscaler that runs in your browser</p>
          </div>
        </div>
        {upscaler.device && (
          <span className={`device-badge device-${upscaler.device}`}>
            <span className="device-dot" />
            {upscaler.device === "webgpu" ? "WebGPU" : "WASM (CPU)"}
          </span>
        )}
      </header>

      <main className="workspace">
        <aside className="panel">
          <section className="panel-section">
            <h2 className="panel-title">1 · Image</h2>
            {source ? (
              <div className="source-summary">
                <img className="source-thumb" src={source.url} alt="Selected" />
                <div className="source-meta">
                  <span className="source-name" title={source.file.name}>
                    {source.file.name}
                  </span>
                  <span className="source-dims">
                    {source.width} × {source.height}
                    {" · "}
                    {formatBytes(source.width * source.height)}
                  </span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={clearImage}
                    disabled={busy}
                  >
                    Replace
                  </button>
                </div>
              </div>
            ) : (
              <Dropzone onFile={setImage} />
            )}
          </section>

          <section className="panel-section">
            <h2 className="panel-title">2 · Model</h2>
            <ModelPicker value={modelId} onChange={setModelId} disabled={busy} />
          </section>

          <section className="panel-section">
            <div className="panel-title-row">
              <h2 className="panel-title">3 · Memory</h2>
              <span className="panel-note">Tile size</span>
            </div>
            <div className="segmented">
              {TILE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`segmented-btn${tileSize === opt.value ? " is-active" : ""}`}
                  disabled={busy}
                  onClick={() => setTileSize(opt.value)}
                  title={opt.hint}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="hint-text">
              Smaller tiles use less memory on modest devices; larger tiles
              finish in fewer passes.
            </p>
          </section>

          <div className="panel-actions">
            {busy ? (
              <button type="button" className="btn btn-ghost" onClick={upscaler.cancel}>
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!source}
                onClick={handleUpscale}
              >
                {upscaler.status === "done" ? "Upscale again" : "Upscale"}
                {estimated && (
                  <span className="btn-sub">
                    → {estimated.w} × {estimated.h}
                  </span>
                )}
              </button>
            )}
          </div>
        </aside>

        <section className="stage">
          {upscaler.status === "done" && upscaler.result && source ? (
            <div className="result">
              <CompareSlider beforeUrl={source.url} afterUrl={upscaler.result.url} />
              <div className="result-bar">
                <div className="result-info">
                  <strong>
                    {upscaler.result.width} × {upscaler.result.height}
                  </strong>
                  <span>
                    {(upscaler.result.elapsedMs / 1000).toFixed(1)}s ·{" "}
                    {upscaler.result.device === "webgpu" ? "WebGPU" : "CPU"}
                  </span>
                </div>
                <a
                  className="btn btn-primary"
                  href={upscaler.result.url}
                  download={downloadName}
                >
                  Download PNG
                </a>
              </div>
            </div>
          ) : busy ? (
            <div className="stage-center">
              {source && (
                <img className="stage-preview" src={source.url} alt="Processing" />
              )}
              <div className="stage-progress">
                {upscaler.status === "loading-model" ? (
                  <Progress
                    value={upscaler.downloadProgress}
                    label={upscaler.statusMessage || "Loading model"}
                    sublabel={upscaler.downloadFile}
                  />
                ) : (
                  <Progress
                    value={upscaler.tileProgress}
                    label={upscaler.statusMessage || "Upscaling"}
                    sublabel={
                      upscaler.tilesTotal > 1
                        ? `Tile ${upscaler.tilesDone} of ${upscaler.tilesTotal}`
                        : undefined
                    }
                  />
                )}
              </div>
            </div>
          ) : source ? (
            <div className="stage-center">
              <img className="stage-preview" src={source.url} alt="Selected preview" />
              <p className="stage-hint">
                Ready. Choose a model and press Upscale.
              </p>
            </div>
          ) : (
            <div className="stage-empty">
              <Dropzone onFile={setImage} />
              <p className="stage-hint">
                All processing runs locally in your browser.
              </p>
            </div>
          )}

          {upscaler.status === "error" && (
            <div className="error-banner" role="alert">
              <strong>Something went wrong.</strong>
              <span>{upscaler.error}</span>
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <span>
          Runs locally with{" "}
          <a href="https://huggingface.co/docs/transformers.js" target="_blank" rel="noreferrer">
            Transformers.js
          </a>{" "}
          · Swin2SR models
        </span>
        <span>A vbuild showcase</span>
      </footer>
    </div>
  );
}
