interface ProgressProps {
  /** 0..1, or null for an indeterminate bar. */
  value: number | null;
  label: string;
  sublabel?: string;
}

export function Progress({ value, label, sublabel }: ProgressProps) {
  const pct = value === null ? null : Math.round(value * 100);
  return (
    <div className="progress">
      <div className="progress-labels">
        <span>{label}</span>
        {pct !== null && <span className="progress-pct">{pct}%</span>}
      </div>
      <div
        className={`progress-track${pct === null ? " is-indeterminate" : ""}`}
        role="progressbar"
        aria-valuenow={pct ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="progress-fill"
          style={pct === null ? undefined : { width: `${pct}%` }}
        />
      </div>
      {sublabel && <p className="progress-sub">{sublabel}</p>}
    </div>
  );
}
