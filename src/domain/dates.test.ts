import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, isMonth, relativeDayLabel, monthLabel, shiftMonth, shortDate, toISODate, toMonth, weekStart } from './dates';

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

  it('suma días, calcula el lunes y la distancia', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekStart('2026-12-09')).toBe('2026-12-07'); // miércoles → lunes
    expect(weekStart('2026-12-13')).toBe('2026-12-07'); // domingo → lunes anterior
    expect(weekStart('2026-12-07')).toBe('2026-12-07');
    expect(daysBetween('2026-12-01', '2027-01-01')).toBe(31);
  });

  it('etiqueta relativa del día', () => {
    expect(relativeDayLabel('2026-12-09', '2026-12-09')).toBe('Hoy');
    expect(relativeDayLabel('2026-12-08', '2026-12-09')).toBe('Ayer');
    expect(relativeDayLabel('2026-12-07', '2026-12-09')).toBe('lun 7 dic');
  });
});
