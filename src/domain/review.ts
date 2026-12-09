import type { Day, PlanItem, Session } from '../data/types';
import { monthLabel } from './dates';
import { formatKg } from './load';
import { formatResult, loadMaxKg, resultFor, resultMaxKg } from './session';

export type Verdict = 'progress' | 'consolidate' | 'check' | 'nodata';

export interface ItemReview {
  item: PlanItem;
  verdict: Verdict;
  reason: string;
  suggestion?: string;
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  progress: 'Listo para progresar',
  consolidate: 'Consolidar',
  check: 'Revisar',
  nodata: 'Sin datos',
};

const kgText = (kg: number) => `${formatKg(kg)} kg`;

/** Sugerencia concreta para un ítem listo para progresar (R6.3, R6.3.1). */
function progressSuggestion(item: PlanItem, lastKg: number[] | undefined, kbSequence: number[]): string {
  const p = item.prescription;
  const moreReps = p.sets && p.reps ? `${p.sets}×${(p.repsMax ?? p.reps) + 1}` : undefined;
  const orMoreReps = moreReps ? ` o ${moreReps}` : '';
  if (p.emomMin || p.minutes) return '+1 ronda o +1 rep por minuto';

  const base = item.baseLoad;
  if (base.kind === 'bodyweight') return '+1 rep por serie o agregar lastre';
  if (base.kind !== 'kg') return moreReps ? `Probá ${moreReps}` : 'Subí la intensidad o el volumen';

  const kg = lastKg?.length ? lastKg : base.kg;
  const max = Math.max(...kg);
  const isKb = base.equipment === undefined || base.equipment === 'KB';
  const next = isKb ? [...kbSequence].sort((a, b) => a - b).find((k) => k > max) : undefined;

  if (kg.length > 1) {
    // Con 2 pesas desiguales, primero igualarlas; después, subir una sola.
    if (Math.min(...kg) < max) return `Igualá las pesas: ${formatKg(max)} + ${kgText(max)}`;
    if (next) return `Probá ${formatKg(next)} + ${kgText(max)}${orMoreReps}`;
  } else if (next) {
    return `Probá ${kgText(next)}${orMoreReps}`;
  }
  return moreReps ? `${moreReps} o subí la carga` : 'Subí la carga';
}

/**
 * Revisión mensual de un día (R6.2–R6.4). Usa los resultados registrados en sesiones finalizadas:
 * sin datos con menos de 2; revisar si se salteó en la mitad o más, o si siempre quedó debajo de la carga base;
 * listo para progresar si las 2 últimas están hechas con la carga base o más; si no, consolidar.
 */
export function reviewDay(day: Day, sessions: Session[], kbSequence: number[]): ItemReview[] {
  const finished = sessions.filter((s) => s.dayId === day.id && s.finishedAt !== undefined).sort((a, b) => a.number - b.number);

  return day.items.map((item) => {
    const entries = finished.map((s) => ({ number: s.number, result: resultFor(s, item) })).filter((e) => e.result.status !== 'pending');
    if (entries.length < 2) {
      const n = entries.length;
      return { item, verdict: 'nodata', reason: n ? 'Registrado en 1 sesión' : 'Sin registros todavía' };
    }

    const baseKg = loadMaxKg(item.baseLoad);
    // Sin kg registrados se asume la carga base (p. ej. hecho desde "Cambiar" solo con una nota).
    const below = (r: (typeof entries)[number]['result']) => baseKg !== undefined && (resultMaxKg(r) ?? baseKg) < baseKg;
    const skipped = entries.filter((e) => e.result.status === 'skipped');
    const worked = entries.filter((e) => e.result.status !== 'skipped');

    if (skipped.length * 2 >= entries.length) {
      return {
        item,
        verdict: 'check',
        reason: `Salteado en ${skipped.length} de ${entries.length} sesiones`,
        suggestion: 'Revisá si el ejercicio o la carga son adecuados',
      };
    }
    if (baseKg !== undefined && worked.every((e) => below(e.result))) {
      return {
        item,
        verdict: 'check',
        reason: `Carga menor a la base (${kgText(baseKg)}) en todas las sesiones`,
        suggestion: 'Ajustá la carga base a lo que realmente usás',
      };
    }

    const last2 = entries.slice(-2);
    const ok = (e: (typeof entries)[number]) => e.result.status === 'done' && !below(e.result);
    if (last2.every(ok)) {
      const kgs = last2.map((e) => resultMaxKg(e.result)).filter((v): v is number => v !== undefined);
      const lastLoad = last2[1].result.load;
      const withKg = kgs.length ? ` con ${kgText(Math.max(...kgs))}` : '';
      return {
        item,
        verdict: 'progress',
        reason: `S${last2[0].number} y S${last2[1].number} completos${withKg}`,
        suggestion: progressSuggestion(item, lastLoad?.kind === 'kg' ? lastLoad.kg : kgs.length ? [Math.max(...kgs)] : undefined, kbSequence),
      };
    }

    const issues = entries.filter((e) => !ok(e)).slice(-3);
    return {
      item,
      verdict: 'consolidate',
      reason: issues.map((e) => `S${e.number}: ${formatResult(e.result)}`).join(' · '),
      suggestion: 'Repetí el plan hasta completarlo con la carga base',
    };
  });
}

const VERDICT_ICON: Record<Verdict, string> = { progress: '🟢', consolidate: '🟡', check: '🔴', nodata: '⚪' };
export const VERDICT_ORDER: Verdict[] = ['progress', 'consolidate', 'check', 'nodata'];

/** Revisión como texto, para copiar al armar el CSV del mes siguiente (R6.5). */
export function reviewText(month: string, days: { day: Day; reviews: ItemReview[] }[], summary: string[] = []): string {
  const lines = [`Revisión — ${monthLabel(month)}`, ...summary];
  for (const { day, reviews } of days) {
    lines.push('', day.name);
    for (const verdict of VERDICT_ORDER) {
      const group = reviews.filter((r) => r.verdict === verdict);
      if (!group.length) continue;
      lines.push(`${VERDICT_ICON[verdict]} ${VERDICT_LABEL[verdict]}`);
      for (const r of group) lines.push(`- ${r.item.name}: ${r.reason}${r.suggestion ? ` → ${r.suggestion}` : ''}`);
    }
  }
  return lines.join('\n');
}
