import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Composer } from "./components/Composer";
import { StoryBook } from "./components/StoryBook";
import { Shelf } from "./components/Shelf";
import { useStoryGenerator } from "./hooks/useStoryGenerator";
import type { SavedStory, StorySettings } from "./lib/types";
import { loadHistory, removeFromHistory, saveToHistory } from "./lib/storage";
import { buildShareUrl, encodeShare, readShareFromUrl } from "./lib/share";

const DEFAULT_SETTINGS: StorySettings = {
  premise: "",
  genre: "fairytale",
  style: "storybook",
  aspect: "landscape",
  sceneCount: 4,
};

export function App() {
  const [settings, setSettings] = useState<StorySettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<SavedStory[]>([]);
  const gen = useStoryGenerator();
  const shouldSaveRef = useRef(false);

  const busy = gen.status === "writing";

  // Load history + any shared story on first render.
  useEffect(() => {
    setHistory(loadHistory());
    const shared = readShareFromUrl();
    if (shared) {
      setSettings(shared.c);
      gen.loadStory(shared.s, shared.c);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save freshly generated stories to the shelf when they become ready.
  useEffect(() => {
    if (gen.status === "ready" && gen.story && shouldSaveRef.current) {
      shouldSaveRef.current = false;
      setHistory(saveToHistory(gen.story, settings));
    }
  }, [gen.status, gen.story, settings]);

  const update = useCallback((partial: Partial<StorySettings>) => {
    setSettings((s) => ({ ...s, ...partial }));
  }, []);

  const handleGenerate = useCallback(() => {
    shouldSaveRef.current = true;
    // Clear any stale share hash from a previously opened link.
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
    void gen.generate(settings);
  }, [gen, settings]);

  const handleNew = useCallback(() => {
    gen.reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [gen]);

  const openSaved = useCallback(
    (item: SavedStory) => {
      setSettings(item.settings);
      gen.loadStory(item.story, item.settings);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [gen],
  );

  const removeSaved = useCallback((id: string) => {
    setHistory(removeFromHistory(id));
  }, []);

  const shareUrl = useMemo(() => {
    if (!gen.story) return null;
    const encoded = encodeShare(gen.story, settings);
    return encoded ? buildShareUrl(encoded) : null;
  }, [gen.story, settings]);

  const showBook = gen.status === "ready" && gen.story;

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img className="brand-logo" src="./favicon.svg" alt="" width="36" height="36" />
          <div>
            <h1 className="brand-name">Fable</h1>
            <p className="brand-tag">AI illustrated story studio</p>
          </div>
        </div>
      </header>

      {showBook && gen.story ? (
        <StoryBook
          story={gen.story}
          settings={settings}
          shareUrl={shareUrl}
          onNew={handleNew}
          onRestyle={(style) => update({ style })}
          onReseed={gen.reseedScene}
        />
      ) : (
        <main className="landing">
          {busy ? (
            <div className="writing">
              <div className="writing-orb" />
              <h2>Writing your story…</h2>
              <p>Drafting a {settings.sceneCount}-scene tale with an open model — usually 10–30 seconds. Illustrations appear as you read.</p>
              <button type="button" className="btn btn-ghost" onClick={gen.cancel}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              <div className="hero">
                <h2 className="hero-title">
                  Turn an idea into an <span className="grad">illustrated storybook</span>
                </h2>
                <p className="hero-sub">
                  Describe a premise, choose a look, and get an original story with
                  an illustration for every scene.
                </p>
              </div>

              <Composer
                settings={settings}
                onChange={update}
                onGenerate={handleGenerate}
                busy={busy}
              />

              {gen.status === "error" && (
                <div className="error-banner" role="alert">
                  <strong>Couldn’t create the story.</strong>
                  <span>{gen.error}</span>
                </div>
              )}

              <Shelf items={history} onOpen={openSaved} onRemove={removeSaved} />
            </>
          )}
        </main>
      )}

      <footer className="app-footer">
        <span>
          Story and art from open models via{" "}
          <a href="https://pollinations.ai" target="_blank" rel="noreferrer">
            Pollinations
          </a>
        </span>
        <span>A vbuild showcase</span>
      </footer>
    </div>
  );
}
