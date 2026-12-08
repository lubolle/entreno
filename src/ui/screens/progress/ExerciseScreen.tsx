import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { listExercises, mergeExercises } from '../../../data/repo/exercises';
import { sessionsWithExercises } from '../../../data/repo/sessions';
import type { Exercise } from '../../../data/types';
import { monthLabel, shortDate } from '../../../domain/dates';
import { formatKg } from '../../../domain/load';
import { exerciseHistory, exerciseRecords, type HistoryPoint } from '../../../domain/metrics';
import { normalize } from '../../../domain/normalize';
import { Button, EmptyState, Field, LineChart, Sheet } from '../../components';
import { useNav, useScreenTitle } from '../../nav';

/** Evolución de un ejercicio entre días y meses: gráfico de carga, récords e historial (R5.2, R5.3). */
export function ExerciseScreen() {
  const { route, push } = useNav();
  const exerciseId = route.params?.exerciseId as number;
  const exercise = useLiveQuery(async () => (await db.exercises.get(exerciseId)) ?? null, [exerciseId]);
  const points = useLiveQuery(async () => {
    const [sessions, days] = await Promise.all([sessionsWithExercises([exerciseId]), db.days.toArray()]);
    return exerciseHistory(exerciseId, sessions, new Map(days.map((d) => [d.id!, d.name])));
  }, [exerciseId]);
  const [merging, setMerging] = useState(false);
  useScreenTitle(exercise?.name);

  if (exercise === null) return <EmptyState icon="chart" title="Este ejercicio ya no existe" />;
  if (!exercise || !points) return null;

  const records = exerciseRecords(points);
  const kgPoints = points.filter((p): p is HistoryPoint & { kg: number } => p.kg !== undefined);

  return (
    <div className="stack">
      {exercise.aliases.length > 0 && <p className="muted">También como: {exercise.aliases.join(', ')}</p>}

      {points.length === 0 ? (
        <EmptyState icon="chart" title="Sin registros todavía">
          Cuando registres sesiones con este ejercicio vas a ver acá su evolución.
        </EmptyState>
      ) : (
        <>
          <div className="stat-row">
            {records.maxKg && <Stat label="Mayor carga" value={`${formatKg(records.maxKg.kg)} kg`} detail={shortDate(records.maxKg.date)} />}
            {records.maxE1rm && (
              <Stat
                label="1RM estimado"
                value={`${formatKg(Math.round(records.maxE1rm.value * 10) / 10)} kg`}
                detail={`${formatKg(records.maxE1rm.kg)} kg × ${records.maxE1rm.reps}`}
              />
            )}
            {records.maxVolume && <Stat label="Mayor volumen" value={`${formatKg(records.maxVolume.value)} kg`} detail={shortDate(records.maxVolume.date)} />}
            <Stat label="Registros" value={String(points.length)} detail={`desde ${shortDate(points[0].date)}`} />
          </div>

          {kgPoints.length > 0 && (
            <section className="card stack-sm">
              <h2>Carga por sesión</h2>
              <LineChart
                unit="kg"
                formatValue={formatKg}
                ariaLabel={`Carga de ${exercise.name} por sesión: de ${formatKg(kgPoints[0].kg)} a ${formatKg(kgPoints.at(-1)!.kg)} kg`}
                points={kgPoints.map((p) => ({
                  label: shortDate(p.date),
                  value: p.kg,
                  detail: `${p.dayName} · S${p.number} · ${p.text}`,
                  group: p.month,
                  groupLabel: monthLabel(p.month).replace(/ \d{4}$/, ''),
                }))}
              />
            </section>
          )}

          <section className="stack-sm">
            <h3 className="section-title">Historial</h3>
            <table className="history-table">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Sesión</th>
                  <th scope="col">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map((p, i) => (
                  <tr key={`${p.sessionId}-${i}`} onClick={() => push({ screen: 'session', params: { sessionId: p.sessionId } })}>
                    <td>{shortDate(p.date)}</td>
                    <td>
                      {p.dayName} · S{p.number}
                    </td>
                    <td>{p.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <Button icon="merge" block onClick={() => setMerging(true)}>
        Unir con otro ejercicio
      </Button>
      {merging && <MergeSheet exercise={exercise} onClose={() => setMerging(false)} />}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="card stat">
      <span className="stat__label">{label}</span>
      <strong className="stat__value">{value}</strong>
      {detail && <span className="stat__detail">{detail}</span>}
    </div>
  );
}

/** Une este ejercicio dentro de otro (p. ej. "TGU" → "Turkish Get-Up"), R5.1. */
function MergeSheet({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const { back } = useNav();
  const others = useLiveQuery(async () => (await listExercises()).filter((e) => e.id !== exercise.id)) ?? [];
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<Exercise>();
  const q = normalize(query);

  async function merge() {
    if (!target) return;
    await mergeExercises(exercise.id!, target.id!);
    onClose();
    back();
  }

  return (
    <Sheet
      open
      tall
      title="Unir con otro ejercicio"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!target} onClick={merge}>
            Unir
          </Button>
        </>
      }
    >
      <p className="muted">
        «{exercise.name}» pasa a ser otro nombre del ejercicio que elijas: su historial se suma al de ese ejercicio.
      </p>
      <Field label="Buscar">
        <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      <div className="choice" role="radiogroup" aria-label="Ejercicio destino">
        {others
          .filter((e) => !q || e.key.includes(q))
          .map((e) => (
            <label key={e.id}>
              <input type="radio" name="merge-target" checked={target?.id === e.id} onChange={() => setTarget(e)} />
              {e.name}
            </label>
          ))}
      </div>
    </Sheet>
  );
}
