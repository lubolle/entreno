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

type PlanRef = Pick<PlanItem, 'prescription' | 'baseLoad'>;

const sameLoad = (a: Load, b: Load) => JSON.stringify(a) === JSON.stringify(b);

/**
 * "OK" en un toque (R4.3): marca el ítem hecho y todas sus series completadas (las del plan, o las ya cargadas).
 * Si ya estaba hecho, vuelve a pendiente y desmarca las series conservando sus valores.
 */
export function toggleOk(result: ItemResult, item: PlanRef): ItemResult {
  if (result.status === 'done') {
    const sets = result.sets?.map((s) => ({ ...s, done: false }));
    return { ...result, status: 'pending', asPlanned: false, ...(sets && { sets }) };
  }
  const sets = prefillSets(item, result).map((s) => ({ ...s, done: true }));
  const asPlanned = setsMatchPlan(sets, item) && (!result.load || sameLoad(result.load, item.baseLoad));
  return { ...result, status: 'done', asPlanned, sets, ...(asPlanned && { load: item.baseLoad }) };
}

/** Las series coinciden con lo planeado: misma cantidad, carga base y reps/tiempo de la prescripción. */
export function setsMatchPlan(sets: SetDetail[], item: PlanRef): boolean {
  const plan = prefillSets(item);
  return (
    sets.length === plan.length &&
    sets.every((s, i) => s.kg === plan[i].kg && s.reps === plan[i].reps && s.seconds === plan[i].seconds)
  );
}

/** Cantidad de series a completar: las indicadas, o todas si se quitaron series. */
const requiredSets = (item: PlanRef, sets: SetDetail[]) => Math.min(item.prescription.sets ?? 1, sets.length);

/**
 * Aplica un cambio del detalle de series (R4.5.1): completar las series indicadas marca el ítem hecho
 * (como "OK" si coincide con el plan); algunas, parcial. Si nunca se marcó una serie, se respeta el estado previo
 * (p. ej. hecho desde "Cambiar").
 */
export function applySets(result: ItemResult, item: PlanRef, sets: SetDetail[]): ItemResult {
  const done = sets.filter((s) => s.done).length;
  const hadMarked = result.sets?.some((s) => s.done) ?? false;
  let status: ResultStatus;
  if (done === 0) status = hadMarked ? 'pending' : result.status;
  else status = done >= requiredSets(item, sets) ? 'done' : 'partial';

  const asPlanned =
    status === 'done' &&
    sets.every((s) => s.done) &&
    setsMatchPlan(sets, item) &&
    (!result.load || sameLoad(result.load, item.baseLoad));

  // Con kg por serie, la carga sale de las series; se conserva una carga doble (2 KB) que las series no representan.
  const { load, ...rest } = result;
  const setsHaveKg = sets.some((s) => s.kg !== undefined);
  const twoLoads = load?.kind === 'kg' && load.kg.length > 1;
  const nextLoad = asPlanned ? item.baseLoad : setsHaveKg && !twoLoads ? undefined : load;
  return { ...rest, sets, status, asPlanned, ...(nextLoad && { load: nextLoad }) };
}

export type RestKind = 'sets' | 'exercises';

/** Descanso que corresponde después de marcar una serie (R4.6.2): entre series, o entre ejercicios si fue la última. */
export function restAfterSet(item: PlanRef, sets: SetDetail[]): RestKind {
  return sets.filter((s) => s.done).length >= requiredSets(item, sets) ? 'exercises' : 'sets';
}

/** Segundos de descanso; un descanso indicado en la prescripción ("(1' desc)") reemplaza al de entre series. */
export function restSeconds(kind: RestKind, item: PlanRef, rest: { betweenSets: number; betweenExercises: number }): number {
  if (kind === 'exercises') return rest.betweenExercises;
  return item.prescription.restMin ? item.prescription.restMin * 60 : rest.betweenSets;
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

/** Carga de las series hechas: "16 kg" o "12–16 kg". */
function setsKgLabel(sets: SetDetail[]): string {
  const kg = [...new Set(sets.map((s) => s.kg).filter((v): v is number => v !== undefined))].sort((a, b) => a - b);
  if (!kg.length) return '';
  return kg.length === 1 ? `${formatKg(kg[0])} kg` : `${formatKg(kg[0])}–${formatKg(kg.at(-1)!)} kg`;
}

/**
 * Texto de un resultado para "Anterior" y la grilla: "ok", "16 kg · solo una kb", "20 kg · 5/5/5/4",
 * "parcial · 16 kg · 2/4 series", "salteado".
 */
export function formatResult(result: ItemResult): string {
  if (result.status === 'pending') return '';
  const parts: string[] = [];
  if (result.status === 'skipped') {
    parts.push('salteado');
  } else {
    const sets = result.sets ?? [];
    const doneSets = sets.filter((s) => s.done);
    if (result.status === 'partial') parts.push('parcial');
    if (result.asPlanned) {
      parts.push('ok');
    } else {
      const load = result.load && result.load.kind !== 'none' ? shortLoad(result.load) : setsKgLabel(doneSets);
      if (load) parts.push(load);
      if (result.status === 'partial' && sets.length) parts.push(`${doneSets.length}/${sets.length} series`);
      else if (doneSets.some((s) => s.reps !== undefined)) parts.push(doneSets.map((s) => s.reps ?? '–').join('/'));
    }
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
export function prefillSets(item: PlanRef, result?: Pick<ItemResult, 'sets' | 'load'>): SetDetail[] {
  if (result?.sets?.length) return result.sets;
  const { sets = 1, reps, minutes } = item.prescription;
  const kg = loadMaxKg(result?.load ?? item.baseLoad);
  return Array.from({ length: sets }, () => ({
    ...(kg !== undefined && { kg }),
    ...(reps !== undefined && { reps }),
    ...(minutes !== undefined && { seconds: minutes * 60 }),
    done: false,
  }));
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
