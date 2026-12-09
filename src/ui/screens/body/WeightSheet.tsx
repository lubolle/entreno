import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { deleteWeight, listWeights, saveWeight } from '../../../data/repo/body';
import type { BodyWeight } from '../../../data/types';
import { composition } from '../../../domain/bodyweight';
import { shortDate, toISODate } from '../../../domain/dates';
import { formatKg } from '../../../domain/load';
import { Button, Field, Sheet } from '../../components';

interface WeightSheetProps {
  /** Fecha a editar; por defecto hoy. */
  date?: string;
  onClose: () => void;
}

const parse = (value: string) => (value.trim() === '' ? undefined : Number(value.replace(',', '.')));
const inRange = (v: number | undefined, min: number, max: number) => v === undefined || (v >= min && v <= max);

/** Cargar o corregir el peso de un día (R9.1, R9.5), con IMC y % de grasa opcionales (R9.6). Hoy son 2 toques (R9.4). */
export function WeightSheet({ date, onClose }: WeightSheetProps) {
  const weights = useLiveQuery(listWeights);
  return weights ? <WeightForm weights={weights} initialDate={date ?? toISODate()} onClose={onClose} /> : null;
}

function WeightForm({ weights, initialDate, onClose }: { weights: BodyWeight[]; initialDate: string; onClose: () => void }) {
  const editing = weights.find((w) => w.date === initialDate);
  const initial = editing?.kg ?? weights.at(-1)?.kg;
  // IMC y % de grasa no se precargan (cambian cada día): el último valor queda como referencia.
  const lastBmi = weights.findLast((w) => w.bmi !== undefined)?.bmi;
  const lastFat = weights.findLast((w) => w.bodyFatPct !== undefined)?.bodyFatPct;
  const [date, setDate] = useState(initialDate);
  const [value, setValue] = useState(initial !== undefined ? String(initial) : '');
  const [bmiText, setBmiText] = useState(editing?.bmi !== undefined ? String(editing.bmi) : '');
  const [fatText, setFatText] = useState(editing?.bodyFatPct !== undefined ? String(editing.bodyFatPct) : '');

  const kg = Number(value.replace(',', '.'));
  const bmi = parse(bmiText);
  const fat = parse(fatText);
  const valid = kg >= 20 && kg <= 400 && date <= toISODate() && inRange(bmi, 10, 60) && inRange(fat, 3, 60);
  const existing = weights.find((w) => w.date === date);
  const step = (delta: number) => setValue(String(Math.round(((Number.isFinite(kg) ? kg : 0) + delta) * 10) / 10));
  const parts = fat !== undefined && valid ? composition(kg, fat) : undefined;

  async function save() {
    if (editing && date !== initialDate) await deleteWeight(initialDate);
    await saveWeight(date, kg, { bmi, bodyFatPct: fat });
    onClose();
  }

  async function remove() {
    await deleteWeight(initialDate);
    onClose();
  }

  return (
    <Sheet
      open
      title={editing ? 'Editar peso' : 'Peso de hoy'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!valid} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <Field label="Peso (kg)">
        <span className="row">
          <Button aria-label="Restar 0,1 kg" onClick={() => step(-0.1)}>
            −
          </Button>
          <input
            className="input weight-input"
            type="number"
            inputMode="decimal"
            step={0.1}
            aria-label="Peso en kg"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <Button aria-label="Sumar 0,1 kg" onClick={() => step(0.1)}>
            +
          </Button>
        </span>
      </Field>

      <div className="field-row">
        <Field label="% de grasa (opcional)">
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step={0.1}
            placeholder={lastFat !== undefined ? `último: ${formatKg(lastFat)}` : '—'}
            value={fatText}
            onChange={(e) => setFatText(e.target.value)}
          />
        </Field>
        <Field label="IMC (opcional)">
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step={0.1}
            placeholder={lastBmi !== undefined ? `último: ${formatKg(lastBmi)}` : '—'}
            value={bmiText}
            onChange={(e) => setBmiText(e.target.value)}
          />
        </Field>
      </div>
      {parts && (
        <p className="muted">
          ≈ {formatKg(parts.fatKg)} kg de grasa · {formatKg(parts.leanKg)} kg de masa magra (estimado por la balanza)
        </p>
      )}

      <Field label="Fecha">
        <input className="input" type="date" max={toISODate()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Field>
      {existing && date !== initialDate && (
        <p className="notice notice--warn">
          Ya registraste {formatKg(existing.kg)} kg el {shortDate(date)}: se va a reemplazar.
        </p>
      )}
      {editing && (
        <Button variant="danger" size="sm" icon="trash" onClick={remove}>
          Eliminar registro
        </Button>
      )}
    </Sheet>
  );
}
