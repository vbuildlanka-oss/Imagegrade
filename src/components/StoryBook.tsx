import { useEffect, useState } from "react";
import type { Story, StorySettings } from "../lib/types";
import { STYLES, findPreset } from "../lib/presets";
import { buildImageUrl } from "../lib/pollinations";
import { SceneCard } from "./SceneCard";

interface StoryBookProps {
  story: Story;
  settings: StorySettings;
  shareUrl: string | null;
  onNew: () => void;
  onRestyle: (styleId: string) => void;
  onReseed: (index: number) => void;
}

export function StoryBook({
  story,
  settings,
  shareUrl,
  onNew,
  onRestyle,
  onReseed,
}: StoryBookProps) {
  // page 0 = cover, pages 1..N = scenes
  const [page, setPage] = useState(0);
  const [copied, setCopied] = useState(false);
  const pageCount = story.scenes.length + 1;

  useEffect(() => {
    setPage(0);
  }, [story]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setPage((p) => Math.min(pageCount - 1, p + 1));
      if (e.key === "ArrowLeft") setPage((p) => Math.max(0, p - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pageCount]);

  const coverUrl = buildImageUrl(
    story.scenes[0].imagePrompt,
    settings.style,
    settings.aspect,
    story.scenes[0].seed,
  );

  const copyShare = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this share link:", shareUrl);
    }
  };

  const copyText = async () => {
    const text =
      `${story.title}\n\n` +
      story.scenes.map((s, i) => `${i + 1}. ${s.text}`).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="storybook">
      <div className="book-toolbar">
        <div className="book-title-wrap">
          <h2 className="book-title">{story.title}</h2>
          <span className="book-meta">
            {findPreset(STYLES, settings.style).label} ·{" "}
            {story.scenes.length} scenes
          </span>
        </div>
        <div className="book-tools">
          <label className="restyle">
            <span>Art style</span>
            <select
              value={settings.style}
              onChange={(e) => onRestyle(e.target.value)}
            >
              {STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="tool-btn" onClick={copyText}>
            Copy text
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={copyShare}
            disabled={!shareUrl}
            title={shareUrl ? "Copy a shareable link" : "Story is too large to share by link"}
          >
            {copied ? "Copied!" : "Share"}
          </button>
          <button type="button" className="tool-btn tool-btn-primary" onClick={onNew}>
            New story
          </button>
        </div>
      </div>

      <div className="book-stage">
        {page === 0 ? (
          <div className={`cover aspect-${settings.aspect}`}>
            <img className="cover-img" src={coverUrl} alt="" />
            <div className="cover-overlay">
              <span className="cover-kicker">A {findPreset(STYLES, settings.style).label.toLowerCase()} tale</span>
              <h1 className="cover-title">{story.title}</h1>
              <button
                type="button"
                className="btn btn-primary cover-begin"
                onClick={() => setPage(1)}
              >
                Begin reading
              </button>
            </div>
          </div>
        ) : (
          <SceneCard
            key={page}
            scene={story.scenes[page - 1]}
            index={page - 1}
            title={story.title}
            styleId={settings.style}
            aspectId={settings.aspect}
            onReseed={onReseed}
          />
        )}
      </div>

      <div className="book-nav">
        <button
          type="button"
          className="nav-btn"
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          aria-label="Previous page"
        >
          ‹
        </button>
        <div className="dots">
          {Array.from({ length: pageCount }).map((_, i) => (
            <button
              key={i}
              type="button"
              className={`dot${i === page ? " is-active" : ""}`}
              onClick={() => setPage(i)}
              aria-label={i === 0 ? "Cover" : `Scene ${i}`}
            />
          ))}
        </div>
        <button
          type="button"
          className="nav-btn"
          onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          disabled={page === pageCount - 1}
          aria-label="Next page"
        >
          ›
        </button>
      </div>
    </div>
  );
}
