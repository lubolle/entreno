import { addDays, shiftMonth } from './dates';

export interface WeightPoint {
  date: string;
  kg: number;
}

const sortByDate = (points: WeightPoint[]) => [...points].sort((a, b) => a.date.localeCompare(b.date));
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Promedio móvil de 7 días (R9.2): para cada fecha con registro, el promedio de los registros de los
 * 7 días calendario que terminan en esa fecha. Los días sin registro no cuentan.
 */
export function movingAvg7(points: WeightPoint[]): WeightPoint[] {
  const sorted = sortByDate(points);
  return sorted.map((p) => {
    const from = addDays(p.date, -6);
    const window = sorted.filter((q) => q.date >= from && q.date <= p.date).map((q) => q.kg);
    return { date: p.date, kg: round1(mean(window)) };
  });
}

/** Cambio de la tendencia: último promedio móvil contra el de hace al menos `days` días. */
export function trendChange(points: WeightPoint[], days = 7): number | undefined {
  const trend = movingAvg7(points);
  const last = trend.at(-1);
  if (!last) return undefined;
  const limit = addDays(last.date, -days);
  const before = trend.filter((p) => p.date <= limit).at(-1);
  return before ? round1(last.kg - before.kg) : undefined;
}

export interface MonthWeightStats {
  month: string;
  avg: number;
  min: number;
  max: number;
  count: number;
  /** Diferencia del promedio contra el mes anterior (si tiene registros). */
  deltaVsPrev?: number;
}

function rawMonth(points: WeightPoint[], month: string) {
  const kg = points.filter((p) => p.date.startsWith(month)).map((p) => p.kg);
  return kg.length ? { avg: round1(mean(kg)), min: Math.min(...kg), max: Math.max(...kg), count: kg.length } : undefined;
}

/** Estadísticas de un mes (R9.3). */
export function monthStats(points: WeightPoint[], month: string): MonthWeightStats | undefined {
  const stats = rawMonth(points, month);
  if (!stats) return undefined;
  const prev = rawMonth(points, shiftMonth(month, -1));
  return { month, ...stats, ...(prev && { deltaVsPrev: round1(stats.avg - prev.avg) }) };
}

/** Meses con registros, del más reciente al más viejo. */
export function monthsWithData(points: WeightPoint[]): string[] {
  return [...new Set(points.map((p) => p.date.slice(0, 7)))].sort().reverse();
}
