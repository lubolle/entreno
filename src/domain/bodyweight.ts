import { addDays, shiftMonth } from './dates';

/** Un valor por fecha: peso en kg, % de grasa, etc. */
export interface SeriesPoint {
  date: string;
  value: number;
}

const sortByDate = (points: SeriesPoint[]) => [...points].sort((a, b) => a.date.localeCompare(b.date));
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Promedio móvil de 7 días (R9.2): para cada fecha con registro, el promedio de los registros de los
 * 7 días calendario que terminan en esa fecha. Los días sin registro no cuentan.
 */
export function movingAvg7(points: SeriesPoint[]): SeriesPoint[] {
  const sorted = sortByDate(points);
  return sorted.map((p) => {
    const from = addDays(p.date, -6);
    const window = sorted.filter((q) => q.date >= from && q.date <= p.date).map((q) => q.value);
    return { date: p.date, value: round1(mean(window)) };
  });
}

/** Cambio de la tendencia: último promedio móvil contra el de hace al menos `days` días. */
export function trendChange(points: SeriesPoint[], days = 7): number | undefined {
  const trend = movingAvg7(points);
  const last = trend.at(-1);
  if (!last) return undefined;
  const limit = addDays(last.date, -days);
  const before = trend.filter((p) => p.date <= limit).at(-1);
  return before ? round1(last.value - before.value) : undefined;
}

export interface MonthStats {
  month: string;
  avg: number;
  min: number;
  max: number;
  count: number;
  /** Diferencia del promedio contra el mes anterior (si tiene registros). */
  deltaVsPrev?: number;
}

function rawMonth(points: SeriesPoint[], month: string) {
  const values = points.filter((p) => p.date.startsWith(month)).map((p) => p.value);
  return values.length
    ? { avg: round1(mean(values)), min: Math.min(...values), max: Math.max(...values), count: values.length }
    : undefined;
}

/** Estadísticas de un mes (R9.3, R9.8). */
export function monthStats(points: SeriesPoint[], month: string): MonthStats | undefined {
  const stats = rawMonth(points, month);
  if (!stats) return undefined;
  const prev = rawMonth(points, shiftMonth(month, -1));
  return { month, ...stats, ...(prev && { deltaVsPrev: round1(stats.avg - prev.avg) }) };
}

/** Meses con registros, del más reciente al más viejo. */
export function monthsWithData(points: SeriesPoint[]): string[] {
  return [...new Set(points.map((p) => p.date.slice(0, 7)))].sort().reverse();
}

/** Masa grasa y magra estimadas a partir del % de grasa de la balanza (R9.7). */
export function composition(kg: number, fatPct: number): { fatKg: number; leanKg: number } {
  const fatKg = round1((kg * fatPct) / 100);
  return { fatKg, leanKg: round1(kg - fatKg) };
}

/** Series de peso y % de grasa a partir de los registros (solo los que tienen el dato). */
export function weightSeries(records: { date: string; kg: number; bodyFatPct?: number }[]) {
  return {
    weight: records.map((r) => ({ date: r.date, value: r.kg })),
    fat: records.filter((r) => r.bodyFatPct !== undefined).map((r) => ({ date: r.date, value: r.bodyFatPct! })),
  };
}
