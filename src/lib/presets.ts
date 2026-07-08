export interface Preset {
  id: string;
  label: string;
  /** Extra guidance blended into the request. */
  hint: string;
}

export const GENRES: Preset[] = [
  { id: "fairytale", label: "Fairy tale", hint: "a whimsical fairy tale with a gentle moral" },
  { id: "scifi", label: "Sci-fi", hint: "an imaginative science-fiction adventure" },
  { id: "mystery", label: "Mystery", hint: "an intriguing mystery with a satisfying reveal" },
  { id: "fantasy", label: "Fantasy", hint: "an epic fantasy full of wonder" },
  { id: "bedtime", label: "Bedtime", hint: "a soothing, cozy bedtime story for children" },
  { id: "fable", label: "Fable", hint: "a short fable with talking animals and a lesson" },
  { id: "adventure", label: "Adventure", hint: "a thrilling adventure with high stakes" },
  { id: "noir", label: "Noir", hint: "a moody noir tale with atmosphere and tension" },
];

export const STYLES: Preset[] = [
  {
    id: "storybook",
    label: "Storybook",
    hint: "classic children's storybook illustration, soft colors, hand-painted, warm and detailed",
  },
  {
    id: "watercolor",
    label: "Watercolor",
    hint: "delicate watercolor painting, soft washes, textured paper, gentle gradients",
  },
  {
    id: "cinematic",
    label: "Cinematic",
    hint: "cinematic concept art, dramatic lighting, volumetric fog, highly detailed, film still",
  },
  {
    id: "anime",
    label: "Anime",
    hint: "anime illustration, vibrant, clean line art, expressive, studio-quality",
  },
  {
    id: "pixel",
    label: "Pixel art",
    hint: "detailed pixel art, retro 16-bit game aesthetic, crisp pixels, rich palette",
  },
  {
    id: "ink",
    label: "Ink sketch",
    hint: "black and white ink illustration, cross-hatching, expressive linework, vintage engraving",
  },
  {
    id: "lowpoly",
    label: "3D render",
    hint: "stylized 3D render, soft global illumination, clay-like materials, Pixar-inspired",
  },
  {
    id: "papercut",
    label: "Paper cut",
    hint: "layered paper-cut craft art, depth, soft shadows, tactile handmade look",
  },
];

export interface AspectPreset extends Preset {
  width: number;
  height: number;
}

export const ASPECTS: AspectPreset[] = [
  { id: "landscape", label: "Landscape", hint: "16:9", width: 1024, height: 576 },
  { id: "square", label: "Square", hint: "1:1", width: 800, height: 800 },
  { id: "portrait", label: "Portrait", hint: "3:4", width: 768, height: 1024 },
];

export const SCENE_COUNTS = [3, 4, 5, 6];

export const SAMPLE_PREMISES = [
  "A lighthouse keeper discovers a map hidden inside a bottle.",
  "A young inventor builds a robot that is afraid of the dark.",
  "A fox and a crane learn to share the last berries before winter.",
  "A girl finds a door in her garden that only opens at midnight.",
  "The last dragon returns to a city that has forgotten how to dream.",
  "A clockmaker's apprentice fixes a watch that can pause time.",
  "Two rival star-sailors are stranded on the same tiny moon.",
  "A cat leads a lost child home through a city of lanterns.",
  "A gardener grows a flower that hums forgotten songs.",
  "A detective mouse solves the case of the missing cheese moon.",
];

export function randomPremise(): string {
  return SAMPLE_PREMISES[Math.floor(Math.random() * SAMPLE_PREMISES.length)];
}

export function findPreset(list: Preset[], id: string): Preset {
  return list.find((p) => p.id === id) ?? list[0];
}
