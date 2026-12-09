import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { listExercises } from '../../../data/repo/exercises';
import { shortDate } from '../../../domain/dates';
import { formatKg } from '../../../domain/load';
import { exerciseHistory } from '../../../domain/metrics';
import { normalize } from '../../../domain/normalize';
import { EmptyState, Field, Icon, Segmented, Sparkline } from '../../components';
import { useSessionState } from '../../hooks';
import { useNav } from '../../nav';
import { BodyWeightView } from './BodyWeightView';
import { WellbeingView } from './WellbeingView';

const VIEWS = [
  { value: 'exercises', label: 'Ejercicios' },
  { value: 'weight', label: 'Peso' },
  { value: 'wellbeing', label: 'Bienestar' },
] as const;
type View = (typeof VIEWS)[number]['value'];

/** Progreso: ejercicios, peso corporal y bienestar. */
export function ProgressScreen() {
  const [view, setView] = useSessionState('progress.view', 'exercises');
  const current = (VIEWS.some((v) => v.value === view) ? view : 'exercises') as View;
  return (
    <div className="stack">
      <Segmented label="Vista de progreso" options={[...VIEWS]} value={current} onChange={setView} />
      {current === 'exercises' && <ExercisesView />}
      {current === 'weight' && <BodyWeightView />}
      {current === 'wellbeing' && <WellbeingView />}
    </div>
  );
}

/** Ejercicios con su última carga y tendencia (R5.2). */
function ExercisesView() {
  const { push } = useNav();
  const [query, setQuery] = useState('');
  const data = useLiveQuery(async () => {
    const [exercises, sessions, days] = await Promise.all([listExercises(), db.sessions.toArray(), db.days.toArray()]);
    const dayNames = new Map(days.map((d) => [d.id!, d.name]));
    return exercises.map((exercise) => ({ exercise, points: exerciseHistory(exercise.id!, sessions, dayNames) }));
  });

  if (!data) return null;
  if (!data.length) {
    return (
      <EmptyState icon="chart" title="Sin ejercicios todavía">
        Importá un día en Entreno y registrá sesiones para ver tu evolución.
      </EmptyState>
    );
  }

  const q = normalize(query);
  const rows = data
    .filter(({ exercise }) => !q || exercise.key.includes(q) || exercise.aliases.some((a) => a.includes(q)))
    .sort((a, b) => (b.points.at(-1)?.date ?? '').localeCompare(a.points.at(-1)?.date ?? '') || a.exercise.key.localeCompare(b.exercise.key));

  return (
    <div className="stack">
      <Field label="Buscar ejercicio">
        <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      <ul className="list">
        {rows.map(({ exercise, points }) => {
          const last = points.at(-1);
          const kgs = points.map((p) => p.kg).filter((v): v is number => v !== undefined);
          return (
            <li key={exercise.id}>
              <button type="button" className="list__row" onClick={() => push({ screen: 'exercise', params: { exerciseId: exercise.id } })}>
                <span>
                  <strong>{exercise.name}</strong>
                  <small>
                    {last
                      ? `Última: ${shortDate(last.date)}${last.kg !== undefined ? ` · ${formatKg(last.kg)} kg` : ` · ${last.text}`}`
                      : 'Sin registros todavía'}
                  </small>
                </span>
                <span className="row">
                  <Sparkline values={kgs} />
                  <Icon name="chevron" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
