import { describe, expect, it } from 'vitest';
import { composition, monthStats, monthsWithData, movingAvg7, trendChange, weightSeries } from './bodyweight';

const w = (date: string, value: number) => ({ date, value });

describe('movingAvg7', () => {
  it('promedia los registros de los 7 días que terminan en cada fecha, sin contar días vacíos', () => {
    const points = [w('2026-12-01', 82), w('2026-12-03', 81), w('2026-12-08', 80), w('2026-12-07', 80.5)];
    expect(movingAvg7(points)).toEqual([
      w('2026-12-01', 82),
      w('2026-12-03', 81.5),
      w('2026-12-07', 81.2), // 01, 03 y 07 → (82 + 81 + 80.5) / 3
      w('2026-12-08', 80.5), // 03 (a 5 días), 07 y 08; el 01 queda afuera
    ]);
  });
});

describe('trendChange', () => {
  it('compara la última tendencia contra la de hace 7 días o más', () => {
    const points = [w('2026-12-01', 82), w('2026-12-08', 81), w('2026-12-09', 80)];
    // tendencia: 01 → 82; 08 → 81 (el 01 está a 7 días: fuera de la ventana); 09 → 80.5
    expect(trendChange(points)).toBe(-1.5);
    expect(trendChange([w('2026-12-01', 82), w('2026-12-03', 81)])).toBeUndefined();
    expect(trendChange([])).toBeUndefined();
  });
});

describe('monthStats', () => {
  const points = [w('2026-11-10', 83), w('2026-11-20', 82), w('2026-12-01', 81.5), w('2026-12-15', 80.7), w('2026-12-20', 81)];

  it('promedio, mínimo, máximo y diferencia contra el mes anterior', () => {
    expect(monthStats(points, '2026-12')).toEqual({ month: '2026-12', avg: 81.1, min: 80.7, max: 81.5, count: 3, deltaVsPrev: -1.4 });
    expect(monthStats(points, '2026-11')).toEqual({ month: '2026-11', avg: 82.5, min: 82, max: 83, count: 2 });
    expect(monthStats(points, '2027-01')).toBeUndefined();
  });

  it('lista los meses con datos, del más nuevo al más viejo', () => {
    expect(monthsWithData(points)).toEqual(['2026-12', '2026-11']);
  });
});

describe('composición', () => {
  it('calcula masa grasa y magra', () => {
    expect(composition(81, 18)).toEqual({ fatKg: 14.6, leanKg: 66.4 });
  });

  it('arma la serie de % de grasa solo con los registros que lo tienen', () => {
    const { weight, fat } = weightSeries([
      { date: '2026-12-01', kg: 82, bodyFatPct: 19 },
      { date: '2026-12-02', kg: 81.5 },
    ]);
    expect(weight).toEqual([w('2026-12-01', 82), w('2026-12-02', 81.5)]);
    expect(fat).toEqual([w('2026-12-01', 19)]);
  });
});
