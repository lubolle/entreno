import { Button } from './Button';

interface StepperProps {
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  onChange: (value: number) => void;
  step?: number;
}

/** − valor + para cantidades chicas (columnas, objetivo de porciones). */
export function Stepper({ label, value, min, max, onChange, step = 1 }: StepperProps) {
  return (
    <span className="row stepper" role="group" aria-label={label}>
      <Button size="sm" aria-label={`Menos: ${label}`} disabled={value === undefined || value <= min} onClick={() => onChange(Math.max(min, value! - step))}>
        −
      </Button>
      <strong aria-live="polite">{value ?? '—'}</strong>
      <Button size="sm" aria-label={`Más: ${label}`} disabled={value !== undefined && value >= max} onClick={() => onChange(value === undefined ? min : Math.min(max, value + step))}>
        +
      </Button>
    </span>
  );
}
