import type { SavedStory } from "../lib/types";
import { buildImageUrl } from "../lib/pollinations";

interface ShelfProps {
  items: SavedStory[];
  onOpen: (item: SavedStory) => void;
  onRemove: (id: string) => void;
}

export function Shelf({ items, onOpen, onRemove }: ShelfProps) {
  if (items.length === 0) return null;

  return (
    <section className="shelf">
      <h2 className="shelf-title">Your shelf</h2>
      <div className="shelf-grid">
        {items.map((item) => {
          const cover = item.story.scenes[0];
          const url = buildImageUrl(
            cover.imagePrompt,
            item.settings.style,
            "square",
            cover.seed,
          );
          return (
            <div key={item.id} className="shelf-card">
              <button
                type="button"
                className="shelf-card-open"
                onClick={() => onOpen(item)}
                title={item.story.title}
              >
                <img src={url} alt="" loading="lazy" />
                <span className="shelf-card-title">{item.story.title}</span>
              </button>
              <button
                type="button"
                className="shelf-remove"
                aria-label="Remove"
                onClick={() => onRemove(item.id)}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
