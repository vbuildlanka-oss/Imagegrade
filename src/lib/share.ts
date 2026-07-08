import type { Story, StorySettings } from "./types";

interface SharePayload {
  s: Story;
  c: StorySettings;
}

// UTF-8 safe base64 (handles non-ASCII characters in stories).
function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(b64: string): string {
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Encodes a story + settings into a URL-safe string, or null if too large. */
export function encodeShare(story: Story, settings: StorySettings): string | null {
  try {
    const json = JSON.stringify({ s: story, c: settings } satisfies SharePayload);
    const encoded = toBase64(json)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    // Keep well under common URL length limits.
    if (encoded.length > 12_000) return null;
    return encoded;
  } catch {
    return null;
  }
}

export function decodeShare(encoded: string): SharePayload | null {
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(fromBase64(b64)) as SharePayload;
    if (parsed?.s?.title && Array.isArray(parsed.s.scenes) && parsed.c) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildShareUrl(encoded: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#s=${encoded}`;
}

export function readShareFromUrl(): SharePayload | null {
  const hash = window.location.hash;
  const match = hash.match(/[#&]s=([^&]+)/);
  if (!match) return null;
  return decodeShare(match[1]);
}
