import { MODELS } from "../lib/models";

interface ModelPickerProps {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

export function ModelPicker({ value, onChange, disabled }: ModelPickerProps) {
  return (
    <div className="model-picker" role="radiogroup" aria-label="Upscaling model">
      {MODELS.map((model) => {
        const selected = model.id === value;
        return (
          <button
            key={model.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`model-card${selected ? " is-selected" : ""}`}
            disabled={disabled}
            onClick={() => onChange(model.id)}
          >
            <span className="model-card-head">
              <span className="model-card-label">{model.label}</span>
              <span className="model-card-scale">{model.scale}x</span>
            </span>
            <span className="model-card-desc">{model.description}</span>
            <span className="model-card-size">{model.sizeLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
