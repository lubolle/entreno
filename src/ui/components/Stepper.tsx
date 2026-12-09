import { Button } from './Button';

interface StepperProps {
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/** − valor + para cantidades chicas (columnas, objetivo de porciones). */
export function Stepper({ label, value, min, max, onChange }: StepperProps) {
  return (
    <span className="row stepper" role="group" aria-label={label}>
      <Button size="sm" aria-label={`Menos: ${label}`} disabled={value === undefined || value <= min} onClick={() => onChange(value! - 1)}>
        −
      </Button>
      <strong aria-live="polite">{value ?? '—'}</strong>
      <Button size="sm" aria-label={`Más: ${label}`} disabled={value !== undefined && value >= max} onClick={() => onChange((value ?? min - 1) + 1)}>
        +
      </Button>
    </span>
  );
}
