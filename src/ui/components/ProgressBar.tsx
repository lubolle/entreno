type Tone = 'accent' | 'ok' | 'warn';

interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  tone?: Tone;
  /** Texto a la derecha, p. ej. "3 / 4". */
  caption?: string;
}

export function ProgressBar({ value, max, label, tone = 'accent', caption }: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="progress">
      <div className="progress__head">
        <span>{label}</span>
        {caption && <span className="progress__caption">{caption}</span>}
      </div>
      <div
        className={`progress__track progress--${tone}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div className="progress__fill" style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
