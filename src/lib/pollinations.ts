import type { Scene, Story, StorySettings } from "./types";
import { ASPECTS, GENRES, STYLES, findPreset } from "./presets";

const TEXT_ENDPOINT = "https://text.pollinations.ai/openai";
const IMAGE_ENDPOINT = "https://image.pollinations.ai/prompt/";
const TEXT_MODEL = "openai-fast"; // open model (GPT-OSS 20B), anonymous/free tier

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

/** Builds a Pollinations image URL for a scene. Deterministic for a given seed. */
export function buildImageUrl(
  imagePrompt: string,
  styleId: string,
  aspectId: string,
  seed: number,
): string {
  const style = findPreset(STYLES, styleId).hint;
  const aspect = ASPECTS.find((a) => a.id === aspectId) ?? ASPECTS[0];
  const full = `${imagePrompt}. ${style}. No text, no words, no letters, no watermark.`;
  const params = new URLSearchParams({
    width: String(aspect.width),
    height: String(aspect.height),
    seed: String(seed),
    model: "flux",
    nologo: "true",
  });
  return `${IMAGE_ENDPOINT}${encodeURIComponent(full)}?${params.toString()}`;
}

function extractJson(raw: string): unknown {
  let s = raw.trim();
  // Remove accidental markdown code fences.
  s = s.replace(/^```(?:json)?/i, "").replace(/```$/g, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in the model response.");
  }
  return JSON.parse(s.slice(start, end + 1));
}

interface RawStory {
  title?: unknown;
  scenes?: unknown;
}

function coerceStory(parsed: unknown, sceneCount: number): Story {
  const obj = parsed as RawStory;
  const rawScenes = Array.isArray(obj.scenes) ? obj.scenes : [];
  const scenes: Scene[] = rawScenes
    .map((s): Scene | null => {
      const o = s as { text?: unknown; image_prompt?: unknown; imagePrompt?: unknown };
      const text = typeof o.text === "string" ? o.text.trim() : "";
      const prompt =
        typeof o.image_prompt === "string"
          ? o.image_prompt.trim()
          : typeof o.imagePrompt === "string"
            ? (o.imagePrompt as string).trim()
            : "";
      if (!text || !prompt) return null;
      return { text, imagePrompt: prompt, seed: randomSeed() };
    })
    .filter((s): s is Scene => s !== null)
    .slice(0, sceneCount);

  if (scenes.length === 0) {
    throw new Error("The story came back empty. Please try again.");
  }

  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim()
      : "Untitled Story";

  return { title, scenes };
}

async function postText(
  messages: { role: string; content: string }[],
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch(TEXT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: TEXT_MODEL,
      messages,
      temperature: 0.85,
      // openai-fast is a reasoning model; keep reasoning minimal so the token
      // budget goes to the actual JSON answer (otherwise content is truncated).
      reasoning_effort: "low",
      max_tokens: 3000,
    }),
    signal,
  });

  if (!res.ok) {
    if (res.status === 429) {
      throw new Error("The free text model is busy right now. Please try again in a moment.");
    }
    throw new Error(`Story service error (${res.status}).`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("The model returned an empty response.");
  return content;
}

function buildMessages(settings: StorySettings, strict: boolean) {
  const genre = findPreset(GENRES, settings.genre).hint;
  const n = settings.sceneCount;
  const system =
    `You are a masterful storyteller and picture-book author. Write an original short story: ${genre}. ` +
    `Respond with STRICT MINIFIED JSON only — no markdown, no code fences, no commentary. ` +
    `Schema: {"title": string, "scenes": [{"text": string, "image_prompt": string}]}. ` +
    `Rules: exactly ${n} scenes; each "text" is 2 to 4 vivid sentences that advance the plot; ` +
    `each "image_prompt" is a concrete visual description of that exact scene (main subject, setting, action, mood, lighting) in 15 to 35 words, ` +
    `describing only what is visible with no text or letters in the image; keep characters and setting visually consistent across scenes.` +
    (strict ? " Output ONLY the JSON object and nothing else." : "");
  const user =
    `Premise: ${settings.premise.trim() || "Surprise me with an original, imaginative idea."}`;
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

/**
 * Generates a full story (title + scenes with image prompts) from settings.
 * Retries once with a stricter instruction if the first response isn't valid JSON.
 */
export async function generateStory(
  settings: StorySettings,
  externalSignal?: AbortSignal,
): Promise<Story> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onAbort);

  try {
    let lastError: unknown;
    // Retry a few times: covers transient empty responses, rate limits, and
    // the occasional non-JSON reply from the model.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (controller.signal.aborted) break;
      try {
        const content = await postText(
          buildMessages(settings, attempt > 0),
          controller.signal,
        );
        return coerceStory(extractJson(content), settings.sceneCount);
      } catch (err) {
        lastError = err;
        if (controller.signal.aborted) break;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error("Could not create the story. Please try again.");
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}
