import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { saveCheckin } from '../../../data/repo/body';
import type { DailyCheckin } from '../../../data/types';
import { shortDate, toISODate } from '../../../domain/dates';
import { Button, Field, Sheet } from '../../components';
import { useSettings } from '../../hooks';
import { ProteinCounter } from './ProteinCounter';

type Rating = 1 | 2 | 3 | 4 | 5;

interface CheckinSheetProps {
  date?: string;
  onClose: () => void;
}

/** Check-in diario (R12.1–R12.4). Cada campo se guarda al tocarlo; todos son opcionales. */
export function CheckinSheet({ date = toISODate(), onClose }: CheckinSheetProps) {
  const checkin = useLiveQuery(async () => (await db.checkins.get(date)) ?? null, [date]);
  const { proteinTarget } = useSettings();
  const today = date === toISODate();

  return (
    <Sheet
      open
      title={today ? 'Check-in de hoy' : `Check-in del ${shortDate(date)}`}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Listo
        </Button>
      }
    >
      {checkin !== undefined && <CheckinForm date={date} checkin={checkin ?? undefined} proteinTarget={proteinTarget} />}
    </Sheet>
  );
}

type Fields = Pick<DailyCheckin, 'sleep' | 'energy' | 'proteinPortions'>;

function CheckinForm({ date, checkin, proteinTarget }: { date: string; checkin?: DailyCheckin; proteinTarget: number }) {
  // Estado local que se actualiza en el momento: dos toques rápidos en "+" no se pisan esperando a la base.
  const [values, setValues] = useState<Fields>({ sleep: checkin?.sleep, energy: checkin?.energy, proteinPortions: checkin?.proteinPortions });
  const [note, setNote] = useState(checkin?.note ?? '');
  const update = (patch: Fields) => {
    setValues((v) => ({ ...v, ...patch }));
    void saveCheckin(date, patch);
  };
  return (
    <>
      <RatingRow label="Sueño" value={values.sleep} onChange={(sleep) => update({ sleep })} />
      <RatingRow label="Energía" value={values.energy} onChange={(energy) => update({ energy })} />
      <p className="muted rating-hint">1 = muy mal · 5 = excelente. Tocá de nuevo para borrar.</p>

      <ProteinCounter value={values.proteinPortions} target={proteinTarget} onChange={(proteinPortions) => update({ proteinPortions })} />

      <Field label="Nota">
        <input
          className="input"
          value={note}
          placeholder="p. ej. dormí poco, viaje"
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => saveCheckin(date, { note: note.trim() || undefined })}
        />
      </Field>
    </>
  );
}

function RatingRow({ label, value, onChange }: { label: string; value?: Rating; onChange: (value: Rating | undefined) => void }) {
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="rating" role="group" aria-label={label}>
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${label} ${n}`}
            aria-pressed={value === n}
            onClick={() => onChange(value === n ? undefined : n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
