export type Engine = "device" | "cloud";

interface EngineToggleProps {
  value: Engine;
  onChange: (engine: Engine) => void;
  disabled?: boolean;
}

const OPTIONS: { id: Engine; label: string; hint: string }[] = [
  { id: "cloud", label: "Cloud", hint: "Real-ESRGAN · GPU · fastest" },
  { id: "device", label: "On-device", hint: "Swin2SR · private · offline" },
];

export function EngineToggle({ value, onChange, disabled }: EngineToggleProps) {
  return (
    <div className="engine-toggle" role="radiogroup" aria-label="Upscaling engine">
      {OPTIONS.map((opt) => {
        const selected = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`engine-option${selected ? " is-selected" : ""}`}
            disabled={disabled}
            onClick={() => onChange(opt.id)}
          >
            <span className="engine-option-label">{opt.label}</span>
            <span className="engine-option-hint">{opt.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
