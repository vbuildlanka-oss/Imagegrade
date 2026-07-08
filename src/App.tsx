import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dropzone } from "./components/Dropzone";
import { ModelPicker } from "./components/ModelPicker";
import { Progress } from "./components/Progress";
import { CompareSlider } from "./components/CompareSlider";
import { EngineToggle, type Engine } from "./components/EngineToggle";
import { DEFAULT_MODEL_ID, getModel } from "./lib/models";
import { downloadUrl } from "./lib/download";
import { useUpscaler } from "./hooks/useUpscaler";
import { useCloudUpscaler } from "./hooks/useCloudUpscaler";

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

const CLOUD_SCALES = [2, 4];

function formatCount(px: number): string {
  if (px >= 1_000_000) return `${(px / 1_000_000).toFixed(1)} MP`;
  return `${(px / 1000).toFixed(0)} K`;
}

export function App() {
  const [source, setSource] = useState<SourceImage | null>(null);
  const [engine, setEngine] = useState<Engine>("cloud");

  // On-device engine settings.
  const [modelId, setModelId] = useState(DEFAULT_MODEL_ID);
  const [tileSize, setTileSize] = useState(256);

  // Cloud engine settings.
  const [cloudScale, setCloudScale] = useState(4);
  const [faceEnhance, setFaceEnhance] = useState(false);

  const sourceUrlRef = useRef<string | null>(null);

  const device = useUpscaler();
  const cloud = useCloudUpscaler();

  const deviceModel = useMemo(() => getModel(modelId), [modelId]);

  const deviceBusy =
    device.status === "loading-model" || device.status === "processing";
  const cloudBusy = cloud.status === "uploading" || cloud.status === "processing";
  const busy = engine === "device" ? deviceBusy : cloudBusy;

  const resetEngines = useCallback(() => {
    device.reset();
    cloud.reset();
  }, [device, cloud]);

  const setImage = useCallback(
    (file: File) => {
      resetEngines();
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      const img = new Image();
      img.onload = () => {
        setSource({ file, url, width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = url;
    },
    [resetEngines],
  );

  useEffect(() => {
    return () => {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    };
  }, []);

  const clearImage = useCallback(() => {
    resetEngines();
    if (sourceUrlRef.current) {
      URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = null;
    }
    setSource(null);
  }, [resetEngines]);

  const switchEngine = useCallback(
    (next: Engine) => {
      if (next === engine) return;
      resetEngines();
      setEngine(next);
    },
    [engine, resetEngines],
  );

  const scale = engine === "device" ? deviceModel.scale : cloudScale;

  const estimated = useMemo(() => {
    if (!source) return null;
    return { w: source.width * scale, h: source.height * scale };
  }, [source, scale]);

  const handleUpscale = useCallback(() => {
    if (!source) return;
    if (engine === "device") {
      void device.run(source.file, modelId, tileSize);
    } else {
      void cloud.run(source.file, { scale: cloudScale, faceEnhance });
    }
  }, [source, engine, device, cloud, modelId, tileSize, cloudScale, faceEnhance]);

  const cancel = useCallback(() => {
    if (engine === "device") device.cancel();
    else cloud.reset();
  }, [engine, device, cloud]);

  // Unified view of whichever engine is active.
  const result =
    engine === "device"
      ? device.status === "done" && device.result
        ? {
            url: device.result.url,
            width: device.result.width,
            height: device.result.height,
            elapsedMs: device.result.elapsedMs,
            label: device.result.device === "webgpu" ? "WebGPU" : "CPU",
          }
        : null
      : cloud.status === "done" && cloud.result
        ? {
            url: cloud.result.url,
            width: cloud.result.width,
            height: cloud.result.height,
            elapsedMs: cloud.result.elapsedMs,
            label: "Real-ESRGAN",
          }
        : null;

  const error = engine === "device" ? device.error : cloud.error;
  const isDone = engine === "device" ? device.status === "done" : cloud.status === "done";

  const downloadName = useMemo(() => {
    if (!source) return "upscaled.png";
    const base = source.file.name.replace(/\.[^.]+$/, "");
    return `${base}_${scale}x_upscaled.png`;
  }, [source, scale]);

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img className="brand-logo" src="./favicon.svg" alt="" width="34" height="34" />
          <div>
            <h1 className="brand-name">ImageGrade</h1>
            <p className="brand-tag">AI image upscaler — cloud or on-device</p>
          </div>
        </div>
        {engine === "device" && device.device && (
          <span className={`device-badge device-${device.device}`}>
            <span className="device-dot" />
            {device.device === "webgpu" ? "WebGPU" : "WASM (CPU)"}
          </span>
        )}
        {engine === "cloud" && (
          <span className="device-badge device-cloud">
            <span className="device-dot" />
            Cloud · Real-ESRGAN
          </span>
        )}
      </header>

      <main className="workspace">
        <aside className="panel">
          <section className="panel-section">
            <h2 className="panel-title">Engine</h2>
            <EngineToggle value={engine} onChange={switchEngine} disabled={busy} />
          </section>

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
                    {formatCount(source.width * source.height)}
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

          {engine === "device" ? (
            <>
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
                  Runs entirely in your browser. Smaller tiles use less memory;
                  larger tiles finish in fewer passes.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="panel-section">
                <div className="panel-title-row">
                  <h2 className="panel-title">2 · Scale</h2>
                  <span className="panel-note">Upscale factor</span>
                </div>
                <div className="segmented">
                  {CLOUD_SCALES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`segmented-btn${cloudScale === s ? " is-active" : ""}`}
                      disabled={busy}
                      onClick={() => setCloudScale(s)}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </section>
              <section className="panel-section">
                <h2 className="panel-title">3 · Options</h2>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={faceEnhance}
                    disabled={busy}
                    onChange={(e) => setFaceEnhance(e.target.checked)}
                  />
                  <span>
                    Face enhancement
                    <span className="checkbox-hint">
                      Sharpen faces with GFPGAN (best for portraits).
                    </span>
                  </span>
                </label>
                <p className="hint-text">
                  Runs on GPU via the Real-ESRGAN API. Requires the deployed
                  serverless function with a Replicate token.
                </p>
              </section>
            </>
          )}

          <div className="panel-actions">
            {busy ? (
              <button type="button" className="btn btn-ghost" onClick={cancel}>
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!source}
                onClick={handleUpscale}
              >
                {isDone ? "Upscale again" : "Upscale"}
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
          {result && source ? (
            <div className="result">
              <CompareSlider beforeUrl={source.url} afterUrl={result.url} />
              <div className="result-bar">
                <div className="result-info">
                  <strong>
                    {result.width > 0
                      ? `${result.width} × ${result.height}`
                      : "Upscaled"}
                  </strong>
                  <span>
                    {(result.elapsedMs / 1000).toFixed(1)}s · {result.label}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => downloadUrl(result.url, downloadName)}
                >
                  Download PNG
                </button>
              </div>
            </div>
          ) : busy ? (
            <div className="stage-center">
              {source && (
                <img className="stage-preview" src={source.url} alt="Processing" />
              )}
              <div className="stage-progress">
                {engine === "device" && device.status === "loading-model" ? (
                  <Progress
                    value={device.downloadProgress}
                    label={device.statusMessage || "Loading model"}
                    sublabel={device.downloadFile}
                  />
                ) : engine === "device" ? (
                  <Progress
                    value={device.tileProgress}
                    label={device.statusMessage || "Upscaling"}
                    sublabel={
                      device.tilesTotal > 1
                        ? `Tile ${device.tilesDone} of ${device.tilesTotal}`
                        : undefined
                    }
                  />
                ) : (
                  <Progress
                    value={null}
                    label={cloud.statusMessage || "Upscaling"}
                    sublabel="Running Real-ESRGAN on GPU — first run may warm up the model."
                  />
                )}
              </div>
            </div>
          ) : source ? (
            <div className="stage-center">
              <img className="stage-preview" src={source.url} alt="Selected preview" />
              <p className="stage-hint">Ready. Adjust settings and press Upscale.</p>
            </div>
          ) : (
            <div className="stage-empty">
              <Dropzone onFile={setImage} />
              <p className="stage-hint">
                {engine === "device"
                  ? "On-device: all processing runs locally in your browser."
                  : "Cloud: GPU-accelerated Real-ESRGAN for the fastest results."}
              </p>
            </div>
          )}

          {error && (
            <div className="error-banner" role="alert">
              <strong>Something went wrong.</strong>
              <span>{error}</span>
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <span>
          {engine === "device" ? (
            <>
              Runs locally with{" "}
              <a href="https://huggingface.co/docs/transformers.js" target="_blank" rel="noreferrer">
                Transformers.js
              </a>{" "}
              · Swin2SR
            </>
          ) : (
            <>
              GPU inference via{" "}
              <a href="https://replicate.com/nightmareai/real-esrgan" target="_blank" rel="noreferrer">
                Real-ESRGAN
              </a>{" "}
              on Replicate
            </>
          )}
        </span>
        <span>A vbuild showcase</span>
      </footer>
    </div>
  );
}
