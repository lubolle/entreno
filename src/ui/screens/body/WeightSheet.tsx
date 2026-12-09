import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { deleteWeight, listWeights, saveWeight } from '../../../data/repo/body';
import type { BodyWeight } from '../../../data/types';
import { shortDate, toISODate } from '../../../domain/dates';
import { formatKg } from '../../../domain/load';
import { Button, Field, Sheet } from '../../components';

interface WeightSheetProps {
  /** Fecha a editar; por defecto hoy. */
  date?: string;
  onClose: () => void;
}

/** Cargar o corregir el peso de un día (R9.1, R9.5). Precarga el último peso: hoy son 2 toques (R9.4). */
export function WeightSheet({ date, onClose }: WeightSheetProps) {
  const weights = useLiveQuery(listWeights);
  return weights ? <WeightForm weights={weights} initialDate={date ?? toISODate()} onClose={onClose} /> : null;
}

function WeightForm({ weights, initialDate, onClose }: { weights: BodyWeight[]; initialDate: string; onClose: () => void }) {
  const editing = weights.find((w) => w.date === initialDate);
  const initial = editing?.kg ?? weights.at(-1)?.kg;
  const [date, setDate] = useState(initialDate);
  const [value, setValue] = useState(initial !== undefined ? String(initial) : '');
  const kg = Number(value.replace(',', '.'));
  const valid = kg >= 20 && kg <= 400 && date <= toISODate();
  const existing = weights.find((w) => w.date === date);
  const step = (delta: number) => setValue(String(Math.round(((Number.isFinite(kg) ? kg : 0) + delta) * 10) / 10));

  async function save() {
    if (editing && date !== initialDate) await deleteWeight(initialDate);
    await saveWeight(date, kg);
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
