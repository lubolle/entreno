import type { Day, ItemResult, Session } from '../data/types';
import type { ResultStatus } from './load';
import { formatResult, resultFor, resultMaxKg } from './session';

/** 1RM estimado (Epley). Con 1 rep es la carga misma. */
export function e1rm(kg: number, reps: number): number {
  if (reps <= 0) return 0;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}

export interface HistoryPoint {
  sessionId: number;
  date: string;
  month: string;
  dayName: string;
  number: number;
  kg?: number;
  status: ResultStatus;
  text: string;
  result: ItemResult;
}

const byDate = (a: Session, b: Session) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt;

/** Historial de un ejercicio en todas las sesiones finalizadas, entre días y meses (R5.2). */
export function exerciseHistory(exerciseId: number, sessions: Session[], dayNames: Map<number, string>): HistoryPoint[] {
  return sessions
    .filter((s) => s.finishedAt !== undefined)
    .sort(byDate)
    .flatMap((s) =>
      s.results
        .filter((r) => r.exerciseId === exerciseId && r.status !== 'pending')
        .map((r) => ({
          sessionId: s.id!,
          date: s.date,
          month: s.month,
          dayName: dayNames.get(s.dayId) ?? 'Día eliminado',
          number: s.number,
          kg: resultMaxKg(r),
          status: r.status,
          text: formatResult(r),
          result: r,
        })),
    );
}

export interface Records {
  maxKg?: { kg: number; date: string };
  maxE1rm?: { value: number; kg: number; reps: number; date: string };
  maxVolume?: { value: number; date: string };
}

/** Récords (R5.3): mayor carga y, con detalle de series, mayor e1RM y mayor volumen de una sesión. */
export function exerciseRecords(points: HistoryPoint[]): Records {
  const records: Records = {};
  for (const p of points) {
    if (p.kg !== undefined && (!records.maxKg || p.kg > records.maxKg.kg)) records.maxKg = { kg: p.kg, date: p.date };

    const sets = (p.result.sets ?? []).filter((s) => s.done && s.kg !== undefined && s.reps !== undefined);
    let volume = 0;
    for (const s of sets) {
      volume += s.kg! * s.reps!;
      const value = e1rm(s.kg!, s.reps!);
      if (!records.maxE1rm || value > records.maxE1rm.value) records.maxE1rm = { value, kg: s.kg!, reps: s.reps!, date: p.date };
    }
    if (volume > 0 && (!records.maxVolume || volume > records.maxVolume.value)) records.maxVolume = { value: volume, date: p.date };
  }
  return records;
}

export interface DayProgress {
  sessions: number;
  lastDate?: string;
  done: number;
  total: number;
}

/** Adherencia de un día (R5.4): sesiones finalizadas e ítems hechos sobre los planificados. */
export function dayProgress(day: Day, sessions: Session[]): DayProgress {
  const finished = sessions.filter((s) => s.dayId === day.id && s.finishedAt !== undefined);
  const done = finished.reduce((n, s) => n + day.items.filter((i) => resultFor(s, i).status === 'done').length, 0);
  const lastDate = finished.map((s) => s.date).sort().at(-1);
  return { sessions: finished.length, ...(lastDate && { lastDate }), done, total: finished.length * day.items.length };
}
