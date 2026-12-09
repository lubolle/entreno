import { describe, expect, it } from 'vitest';
import type { DailyCheckin } from '../data/types';
import { avg, monthSummary, weekly } from './checkins';

const c = (date: string, extra: Partial<DailyCheckin>): DailyCheckin => ({ date, updatedAt: 0, ...extra });

describe('avg', () => {
  it('ignora los días sin dato', () => {
    expect(avg([4, undefined, 3])).toBe(3.5);
    expect(avg([undefined])).toBeUndefined();
    expect(avg([0, 3])).toBe(1.5); // 0 porciones es un dato
  });
});

describe('weekly', () => {
  it('agrupa de lunes a domingo y promedia cada campo por separado', () => {
    const result = weekly([
      c('2026-12-07', { sleep: 4, proteinPortions: 3 }), // lunes
      c('2026-12-13', { sleep: 2, energy: 5 }), // domingo, misma semana
      c('2026-12-14', { proteinPortions: 5 }), // lunes siguiente
      c('2026-12-15', {}), // sin datos: no cuenta
    ]);
    expect(result).toEqual([
      { week: '2026-12-07', days: 2, sleep: 3, energy: 5, protein: 3 },
      { week: '2026-12-14', days: 1, protein: 5 },
    ]);
  });
});

describe('monthSummary', () => {
  it('promedios del mes y días con la proteína cumplida', () => {
    const checkins = [
      c('2026-12-01', { sleep: 4, energy: 3, proteinPortions: 4 }),
      c('2026-12-02', { sleep: 3, proteinPortions: 2 }),
      c('2026-12-03', { note: 'viaje' }),
      c('2026-11-30', { sleep: 1, proteinPortions: 6 }),
    ];
    expect(monthSummary(checkins, '2026-12', 4)).toEqual({
      sleep: 3.5,
      energy: 3,
      protein: 3,
      daysLogged: 3,
      proteinDaysLogged: 2,
      proteinDaysHit: 1,
    });
    expect(monthSummary([], '2026-12', 4)).toEqual({ daysLogged: 0, proteinDaysLogged: 0, proteinDaysHit: 0 });
  });
});
