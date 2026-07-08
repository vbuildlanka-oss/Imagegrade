import type { StorySettings } from "../lib/types";
import { ASPECTS, GENRES, SCENE_COUNTS, STYLES, randomPremise } from "../lib/presets";

interface ComposerProps {
  settings: StorySettings;
  onChange: (partial: Partial<StorySettings>) => void;
  onGenerate: () => void;
  busy: boolean;
}

export function Composer({ settings, onChange, onGenerate, busy }: ComposerProps) {
  return (
    <div className="composer">
      <div className="field">
        <div className="field-head">
          <label htmlFor="premise">Your idea</label>
          <button
            type="button"
            className="link-btn"
            onClick={() => onChange({ premise: randomPremise() })}
            disabled={busy}
          >
            Surprise me
          </button>
        </div>
        <textarea
          id="premise"
          className="premise-input"
          placeholder="e.g. A lighthouse keeper discovers a map hidden inside a bottle."
          value={settings.premise}
          rows={3}
          disabled={busy}
          onChange={(e) => onChange({ premise: e.target.value })}
        />
      </div>

      <div className="field">
        <label>Genre</label>
        <div className="chips">
          {GENRES.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`chip${settings.genre === g.id ? " is-active" : ""}`}
              disabled={busy}
              onClick={() => onChange({ genre: g.id })}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Art style</label>
        <div className="chips">
          {STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip${settings.style === s.id ? " is-active" : ""}`}
              disabled={busy}
              onClick={() => onChange({ style: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label>Shape</label>
          <div className="segmented">
            {ASPECTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`segmented-btn${settings.aspect === a.id ? " is-active" : ""}`}
                disabled={busy}
                onClick={() => onChange({ aspect: a.id })}
                title={a.hint}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Scenes</label>
          <div className="segmented">
            {SCENE_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                className={`segmented-btn${settings.sceneCount === n ? " is-active" : ""}`}
                disabled={busy}
                onClick={() => onChange({ sceneCount: n })}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-generate"
        onClick={onGenerate}
        disabled={busy}
      >
        {busy ? "Writing your story…" : "Create storybook"}
      </button>
    </div>
  );
}
