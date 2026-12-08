import type { ItemResult, PlanItem, Session, SetDetail } from '../data/types';
import { formatKg, type Load, type ResultStatus } from './load';

type ItemRef = Pick<PlanItem, 'uid' | 'exerciseId'>;

export function emptyResult(item: ItemRef): ItemResult {
  return { itemUid: item.uid, exerciseId: item.exerciseId, status: 'pending', asPlanned: false };
}

export function resultFor(session: Pick<Session, 'results'>, item: ItemRef): ItemResult {
  return session.results.find((r) => r.itemUid === item.uid) ?? emptyResult(item);
}

export function nextSessionNumber(sessions: Pick<Session, 'number'>[]): number {
  return sessions.reduce((max, s) => Math.max(max, s.number), 0) + 1;
}

/** "OK" en un toque (R4.3). Tocar de nuevo deshace, conservando nota y series. */
export function toggleOk(result: ItemResult, item: Pick<PlanItem, 'baseLoad'>): ItemResult {
  if (result.status === 'done' && result.asPlanned) {
    const { load: _load, ...rest } = result;
    return { ...rest, status: 'pending', asPlanned: false };
  }
  return { ...result, status: 'done', asPlanned: true, load: item.baseLoad };
}

export function loadMaxKg(load?: Load): number | undefined {
  return load?.kind === 'kg' && load.kg.length ? Math.max(...load.kg) : undefined;
}

/** Mayor carga del resultado, mirando la carga usada y las series hechas. */
export function resultMaxKg(result: ItemResult): number | undefined {
  if (result.status === 'pending' || result.status === 'skipped') return undefined;
  const values = [loadMaxKg(result.load), ...(result.sets ?? []).filter((s) => s.done).map((s) => s.kg)];
  const kg = values.filter((v): v is number => v !== undefined);
  return kg.length ? Math.max(...kg) : undefined;
}

/** Carga compacta, sin equipo: "16 + 15 kg", "PC". */
export function shortLoad(load: Load): string {
  switch (load.kind) {
    case 'kg':
      return `${load.kg.map(formatKg).join(' + ')} kg`;
    case 'bodyweight':
      return 'PC';
    case 'text':
      return load.text;
    case 'none':
      return '';
  }
}

/** Texto de un resultado para "Anterior" y la grilla: "ok", "16 kg · solo una kb", "salteado". */
export function formatResult(result: ItemResult): string {
  if (result.status === 'pending') return '';
  const parts: string[] = [];
  if (result.status === 'skipped') parts.push('salteado');
  if (result.status === 'partial') parts.push('parcial');
  if (result.status !== 'skipped') {
    if (result.asPlanned) parts.push('ok');
    else if (result.load && result.load.kind !== 'none') parts.push(shortLoad(result.load));
    else if (result.sets?.length) parts.push(`${result.sets.filter((s) => s.done).length}/${result.sets.length} series`);
  }
  if (result.note) parts.push(result.note);
  return parts.join(' · ') || 'hecho';
}

export interface PreviousResult {
  session: Session;
  result: ItemResult;
}

/** Último resultado registrado del ítem en sesiones anteriores del mismo día (R4.2). */
export function previousResult(sessions: Session[], current: Pick<Session, 'id' | 'number'>, item: ItemRef): PreviousResult | undefined {
  const earlier = sessions.filter((s) => s.id !== current.id && s.number < current.number).sort((a, b) => b.number - a.number);
  for (const session of earlier) {
    const result =
      session.results.find((r) => r.itemUid === item.uid) ?? session.results.find((r) => r.exerciseId === item.exerciseId);
    if (result && result.status !== 'pending') return { session, result };
  }
  return undefined;
}

/** Series precargadas desde la prescripción y la carga (R4.5): 4x5 a 16 kg → 4 filas de 5 reps a 16 kg. */
export function prefillSets(item: Pick<PlanItem, 'prescription' | 'baseLoad'>, result: ItemResult): SetDetail[] {
  if (result.sets?.length) return result.sets;
  const { sets = 1, reps, minutes } = item.prescription;
  const kg = loadMaxKg(result.load ?? item.baseLoad);
  return Array.from({ length: sets }, () => ({
    ...(kg !== undefined && { kg }),
    ...(reps !== undefined && { reps }),
    ...(minutes !== undefined && { seconds: minutes * 60 }),
    done: false,
  }));
}

/** Estado según las series: todas hechas → hecho; algunas → parcial; ninguna → pendiente. */
export function statusFromSets(sets: SetDetail[]): ResultStatus {
  const done = sets.filter((s) => s.done).length;
  if (!sets.length || done === 0) return 'pending';
  return done === sets.length ? 'done' : 'partial';
}

export interface SessionSummary {
  done: number;
  partial: number;
  skipped: number;
  pending: number;
  durationMin?: number;
  increases: { uid: string; name: string; from: number; to: number }[];
  records: { uid: string; name: string; kg: number }[];
}

const isBefore = (a: Session, b: Session) => a.date < b.date || (a.date === b.date && a.startedAt < b.startedAt);

/**
 * Resumen al finalizar (R4.8): conteo por estado, cargas que subieron contra la sesión anterior del día
 * y récords de carga contra todas las sesiones anteriores del ejercicio (R5.3).
 */
export function summarizeSession(
  session: Session,
  items: PlanItem[],
  daySessions: Session[],
  exerciseHistory: Session[],
): SessionSummary {
  const summary: SessionSummary = { done: 0, partial: 0, skipped: 0, pending: 0, increases: [], records: [] };
  if (session.finishedAt) summary.durationMin = Math.round((session.finishedAt - session.startedAt) / 60000);

  const earlier = exerciseHistory.filter((s) => s.id !== session.id && s.finishedAt !== undefined && isBefore(s, session));

  for (const item of items) {
    const result = resultFor(session, item);
    summary[result.status]++;
    const kg = resultMaxKg(result);
    if (kg === undefined) continue;

    const previous = previousResult(daySessions, session, item);
    const from = previous && resultMaxKg(previous.result);
    if (from !== undefined && kg > from) summary.increases.push({ uid: item.uid, name: item.name, from, to: kg });

    const best = earlier
      .flatMap((s) => s.results.filter((r) => r.exerciseId === item.exerciseId))
      .map(resultMaxKg)
      .filter((v): v is number => v !== undefined);
    if (best.length && kg > Math.max(...best)) summary.records.push({ uid: item.uid, name: item.name, kg });
  }
  return summary;
}

export interface GridColumn {
  number: number;
  session?: Session;
}

/** Columnas S1…SN de la grilla: al menos `minColumns`, más si hay más sesiones (R3.4.1). */
export function gridColumns(sessions: Session[], minColumns: number): GridColumn[] {
  const count = Math.max(minColumns, ...sessions.map((s) => s.number));
  return Array.from({ length: count }, (_, i) => ({ number: i + 1, session: sessions.find((s) => s.number === i + 1) }));
}
