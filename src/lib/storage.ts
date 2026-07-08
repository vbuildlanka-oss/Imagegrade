import type { SavedStory, Story, StorySettings } from "./types";

const KEY = "fable.history.v1";
const MAX = 12;

export function loadHistory(): SavedStory[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedStory[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveToHistory(story: Story, settings: StorySettings): SavedStory[] {
  const entry: SavedStory = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    story,
    settings,
  };
  const next = [entry, ...loadHistory()].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable — non-fatal.
  }
  return next;
}

export function removeFromHistory(id: string): SavedStory[] {
  const next = loadHistory().filter((s) => s.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
