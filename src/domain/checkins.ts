import type { DailyCheckin } from '../data/types';
import { weekStart } from './dates';

/** Promedio que ignora los días sin dato (R12.7); undefined si no hay ninguno. */
export function avg(values: (number | undefined)[]): number | undefined {
  const present = values.filter((v): v is number => v !== undefined);
  return present.length ? Math.round((present.reduce((s, v) => s + v, 0) / present.length) * 10) / 10 : undefined;
}

export const hasData = (c: DailyCheckin) =>
  c.sleep !== undefined || c.energy !== undefined || c.proteinPortions !== undefined || !!c.note?.trim();

export interface WeekSummary {
  /** Lunes de la semana. */
  week: string;
  sleep?: number;
  energy?: number;
  protein?: number;
  days: number;
}

/** Promedios por semana (lunes a domingo), de la más vieja a la más nueva (R12.5). */
export function weekly(checkins: DailyCheckin[]): WeekSummary[] {
  const groups = new Map<string, DailyCheckin[]>();
  for (const c of checkins.filter(hasData)) {
    const week = weekStart(c.date);
    groups.set(week, [...(groups.get(week) ?? []), c]);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, days]) => {
      const summary: WeekSummary = { week, days: days.length };
      const sleep = avg(days.map((d) => d.sleep));
      const energy = avg(days.map((d) => d.energy));
      const protein = avg(days.map((d) => d.proteinPortions));
      return { ...summary, ...(sleep !== undefined && { sleep }), ...(energy !== undefined && { energy }), ...(protein !== undefined && { protein }) };
    });
}

export interface CheckinMonth {
  sleep?: number;
  energy?: number;
  protein?: number;
  daysLogged: number;
  proteinDaysLogged: number;
  proteinDaysHit: number;
}

/** Resumen del mes para la revisión (R12.6). */
export function monthSummary(checkins: DailyCheckin[], month: string, proteinTarget: number): CheckinMonth {
  const days = checkins.filter((c) => c.date.startsWith(month) && hasData(c));
  const protein = days.map((d) => d.proteinPortions).filter((v): v is number => v !== undefined);
  const summary: CheckinMonth = {
    daysLogged: days.length,
    proteinDaysLogged: protein.length,
    proteinDaysHit: protein.filter((p) => p >= proteinTarget).length,
  };
  const s = avg(days.map((d) => d.sleep));
  const e = avg(days.map((d) => d.energy));
  const p = avg(protein);
  return { ...summary, ...(s !== undefined && { sleep: s }), ...(e !== undefined && { energy: e }), ...(p !== undefined && { protein: p }) };
}
