import { useCallback, useEffect, useRef, useState } from "react";

interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

/**
 * Before/after image comparison with a draggable divider. The "after" image
 * defines the layout size; the "before" image is an absolutely-positioned
 * overlay clipped with clip-path so the two stay pixel-aligned at any width.
 */
export function CompareSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "Original",
  afterLabel = "Upscaled",
}: CompareSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      updateFromClientX(e.clientX);
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [updateFromClientX]);

  return (
    <div
      ref={containerRef}
      className="compare"
      onPointerDown={(e) => {
        draggingRef.current = true;
        updateFromClientX(e.clientX);
      }}
    >
      <img
        className="compare-img"
        src={afterUrl}
        alt="Upscaled result"
        draggable={false}
      />
      <span className="compare-tag compare-tag-right">{afterLabel}</span>

      <div
        className="compare-before"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        aria-hidden="true"
      >
        <img
          className="compare-img"
          src={beforeUrl}
          alt=""
          draggable={false}
        />
        <span className="compare-tag compare-tag-left">{beforeLabel}</span>
      </div>

      <div
        className="compare-handle"
        style={{ left: `${position}%` }}
        role="slider"
        aria-label="Comparison position"
        aria-valuenow={Math.round(position)}
        aria-valuemin={0}
        aria-valuemax={100}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setPosition((p) => Math.max(0, p - 2));
          if (e.key === "ArrowRight") setPosition((p) => Math.min(100, p + 2));
        }}
      >
        <span className="compare-handle-grip">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M8 7 3 12l5 5V7zm8 0v10l5-5-5-5z" />
          </svg>
        </span>
      </div>
    </div>
  );
}
