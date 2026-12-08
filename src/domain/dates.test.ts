import { describe, expect, it } from 'vitest';
import { isMonth, monthLabel, shiftMonth, shortDate, toISODate, toMonth } from './dates';

describe('dates', () => {
  it('usa la fecha local', () => {
    const lateNight = new Date(2026, 11, 8, 23, 59);
    expect(toISODate(lateNight)).toBe('2026-12-08');
    expect(toMonth(lateNight)).toBe('2026-12');
  });

  it('mueve meses cruzando el año', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('valida meses', () => {
    expect(isMonth('2026-12')).toBe(true);
    expect(isMonth('2026-13')).toBe(false);
    expect(isMonth('')).toBe(false);
  });

  it('formatea en español', () => {
    expect(monthLabel('2026-12')).toBe('Diciembre 2026');
    expect(shortDate('2026-11-12')).toBe('12 nov');
  });
});
