import type { Prescription } from './prescription';

export interface IntervalPlan {
  kind: 'emom' | 'rounds';
  rounds: number;
  workSec: number;
  restSec: number;
}

/** Plan de intervalos para EMOM ("EMOM 12'") o rondas por tiempo ("4x2' (1' desc)"). */
export function intervalPlanFor(p: Prescription): IntervalPlan | undefined {
  if (p.emomMin) return { kind: 'emom', rounds: p.emomMin, workSec: 60, restSec: 0 };
  if (p.sets && p.minutes) return { kind: 'rounds', rounds: p.sets, workSec: p.minutes * 60, restSec: (p.restMin ?? 0) * 60 };
  return undefined;
}

export interface IntervalState {
  round: number;
  phase: 'work' | 'rest' | 'done';
  remainingSec: number;
}

/** Estado del intervalo a `elapsedSec` del inicio. No hay descanso después de la última ronda. */
export function intervalState(plan: IntervalPlan, elapsedSec: number): IntervalState {
  const cycle = plan.workSec + plan.restSec;
  const total = plan.rounds * cycle - plan.restSec;
  if (elapsedSec >= total) return { round: plan.rounds, phase: 'done', remainingSec: 0 };
  const index = Math.floor(Math.max(0, elapsedSec) / cycle);
  const within = Math.max(0, elapsedSec) - index * cycle;
  if (within < plan.workSec) return { round: index + 1, phase: 'work', remainingSec: plan.workSec - within };
  return { round: index + 1, phase: 'rest', remainingSec: cycle - within };
}

/** Duración de un descanso: "30 s", "1 min", "1:30 min". */
export function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${formatClock(seconds)} min`;
}

/** 83.2 → "1:24" (redondea hacia arriba para no mostrar 0:00 antes de tiempo). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
