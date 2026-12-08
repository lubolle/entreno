import { useState } from 'react';
import { saveSetting, type Settings } from '../../../data/repo/settings';
import { formatRest } from '../../../domain/timer';
import { Button, Chip, Field, Sheet } from '../../components';

const SET_OPTIONS = [15, 30, 45, 60, 90];
const EXERCISE_OPTIONS = [30, 60, 90, 120, 180];

interface RestSheetProps {
  settings: Settings;
  onClose: () => void;
}

/** Edita los dos descansos (R4.6.3). Se guardan en ajustes y aplican a las próximas sesiones. */
export function RestSheet({ settings, onClose }: RestSheetProps) {
  const [betweenSets, setBetweenSets] = useState(settings.restBetweenSetsSec);
  const [betweenExercises, setBetweenExercises] = useState(settings.restBetweenExercisesSec);
  const valid = betweenSets > 0 && betweenExercises > 0;

  async function save() {
    await saveSetting('restBetweenSetsSec', betweenSets);
    await saveSetting('restBetweenExercisesSec', betweenExercises);
    onClose();
  }

  return (
    <Sheet
      open
      title="Descansos"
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
      <RestField label="Entre series" options={SET_OPTIONS} value={betweenSets} onChange={setBetweenSets} />
      <RestField label="Entre ejercicios" options={EXERCISE_OPTIONS} value={betweenExercises} onChange={setBetweenExercises} />
      <p className="muted">Si el CSV indica un descanso (p. ej. «(1' desc)»), ese se usa entre las series de ese ejercicio.</p>
    </Sheet>
  );
}

function RestField({ label, options, value, onChange }: { label: string; options: number[]; value: number; onChange: (v: number) => void }) {
  return (
    <Field label={label}>
      <div className="row wrap" role="group" aria-label={`${label}: opciones`}>
        {options.map((sec) => (
          <Chip key={sec} selected={value === sec} onClick={() => onChange(sec)}>
            {formatRest(sec)}
          </Chip>
        ))}
      </div>
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={5}
        step={5}
        aria-label={`${label} en segundos`}
        value={value || ''}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}
