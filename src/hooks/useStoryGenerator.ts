import { useCallback, useRef, useState } from "react";
import type { Story, StorySettings } from "../lib/types";
import { generateStory } from "../lib/pollinations";

export type GenStatus = "idle" | "writing" | "ready" | "error";

interface GenState {
  status: GenStatus;
  story: Story | null;
  settings: StorySettings | null;
  error: string | null;
}

const initial: GenState = {
  status: "idle",
  story: null,
  settings: null,
  error: null,
};

export function useStoryGenerator() {
  const [state, setState] = useState<GenState>(initial);
  const abortRef = useRef<AbortController | null>(null);

  const generate = useCallback(async (settings: StorySettings) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({ status: "writing", story: null, settings, error: null });
    try {
      const story = await generateStory(settings, controller.signal);
      if (controller.signal.aborted) return;
      setState({ status: "ready", story, settings, error: null });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({
        status: "error",
        story: null,
        settings,
        error: err instanceof Error ? err.message : "Something went wrong.",
      });
    }
  }, []);

  /** Loads an existing story (from history or a share link) without regenerating. */
  const loadStory = useCallback((story: Story, settings: StorySettings) => {
    abortRef.current?.abort();
    setState({ status: "ready", story, settings, error: null });
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setState(initial);
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState(initial);
  }, []);

  /** Assigns a fresh seed to one scene so its illustration regenerates. */
  const reseedScene = useCallback((index: number) => {
    setState((s) => {
      if (!s.story) return s;
      const scenes = s.story.scenes.map((scene, i) =>
        i === index ? { ...scene, seed: Math.floor(Math.random() * 1_000_000_000) } : scene,
      );
      return { ...s, story: { ...s.story, scenes } };
    });
  }, []);

  return { ...state, generate, loadStory, cancel, reset, reseedScene };
}
