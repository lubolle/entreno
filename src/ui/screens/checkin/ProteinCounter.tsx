import { Stepper } from '../../components';

interface ProteinCounterProps {
  value: number | undefined;
  target: number;
  onChange: (value: number | undefined) => void;
}

const GUIDE = [
  'Una palma de carne, pollo o pescado (~100–120 g cocido)',
  '2–3 huevos',
  '1 scoop de proteína en polvo',
  '1 pote de yogur alto en proteína (~200 g)',
];

/** Porciones de proteína del día con su objetivo (R12.3, R12.4). Sin registrar (—) es distinto de 0. */
export function ProteinCounter({ value, target, onChange }: ProteinCounterProps) {
  const dots = Math.max(target, value ?? 0);
  return (
    <div className="field protein">
      <span className="field__label">Porciones de proteína</span>
      <div className="row protein__row">
        <Stepper label="Porciones de proteína" value={value} min={0} max={20} onChange={onChange} />
        <span className="protein__dots" aria-hidden="true">
          {Array.from({ length: dots }, (_, i) => (
            <span key={i} className={i < (value ?? 0) ? 'protein__dot protein__dot--on' : 'protein__dot'} />
          ))}
        </span>
        <span className="muted">
          {value === undefined ? `objetivo ${target}` : `${value} / ${target}`}
        </span>
      </div>
      {value !== undefined && (
        <button type="button" className="link-button" onClick={() => onChange(undefined)}>
          Borrar
        </button>
      )}
      <details className="protein__guide">
        <summary>¿Qué cuenta como porción?</summary>
        <ul>
          {GUIDE.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
