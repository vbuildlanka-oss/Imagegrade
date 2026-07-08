export interface Scene {
  /** Narration text for this scene. */
  text: string;
  /** Concrete visual description used to generate the illustration. */
  imagePrompt: string;
  /** Seed so the illustration is stable and reproducible/shareable. */
  seed: number;
}

export interface Story {
  title: string;
  scenes: Scene[];
}

export interface StorySettings {
  premise: string;
  genre: string;
  style: string;
  aspect: string;
  sceneCount: number;
}

export interface SavedStory {
  id: string;
  createdAt: number;
  story: Story;
  settings: StorySettings;
}
