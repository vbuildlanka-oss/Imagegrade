import { useEffect, useMemo, useState } from "react";
import type { Scene } from "../lib/types";
import { buildImageUrl } from "../lib/pollinations";
import { downloadImage, slugify } from "../lib/download";

interface SceneCardProps {
  scene: Scene;
  index: number;
  title: string;
  styleId: string;
  aspectId: string;
  onReseed: (index: number) => void;
}

type ImgStatus = "loading" | "loaded" | "error";

export function SceneCard({
  scene,
  index,
  title,
  styleId,
  aspectId,
  onReseed,
}: SceneCardProps) {
  const url = useMemo(
    () => buildImageUrl(scene.imagePrompt, styleId, aspectId, scene.seed),
    [scene.imagePrompt, scene.seed, styleId, aspectId],
  );
  const [status, setStatus] = useState<ImgStatus>("loading");

  // Reset load state whenever the image URL changes (restyle or reseed).
  useEffect(() => {
    setStatus("loading");
  }, [url]);

  return (
    <article className="scene">
      <div className={`scene-art aspect-${aspectId}`}>
        {status !== "loaded" && (
          <div className={`scene-art-state${status === "error" ? " is-error" : ""}`}>
            {status === "loading" ? (
              <>
                <span className="shimmer" />
                <span className="scene-art-label">Illustrating…</span>
              </>
            ) : (
              <button
                type="button"
                className="retry-btn"
                onClick={() => onReseed(index)}
              >
                Illustration failed — retry
              </button>
            )}
          </div>
        )}
        <img
          src={url}
          alt={scene.imagePrompt}
          className="scene-img"
          loading="lazy"
          style={{ opacity: status === "loaded" ? 1 : 0 }}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
        />

        <div className="scene-art-actions">
          <button
            type="button"
            className="chip-btn"
            title="Regenerate this illustration"
            onClick={() => onReseed(index)}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            Reroll
          </button>
          <button
            type="button"
            className="chip-btn"
            title="Download this illustration"
            disabled={status !== "loaded"}
            onClick={() => downloadImage(url, `${slugify(title)}-${index + 1}.jpg`)}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M7 10l5 5 5-5" />
              <path d="M12 15V3" />
            </svg>
            Save
          </button>
        </div>
      </div>

      <div className="scene-text">
        <span className="scene-num">Scene {index + 1}</span>
        <p>{scene.text}</p>
      </div>
    </article>
  );
}
