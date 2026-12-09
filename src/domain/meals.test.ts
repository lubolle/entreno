import { describe, expect, it } from 'vitest';
import type { Meal } from '../data/types';
import { byMeal, entryKey, searchEntries, suggest } from './meals';

let created = 0;
const e = (text: string, date: string, meal: Meal = 'desayuno', order = 0) => ({
  text,
  key: entryKey(text),
  date,
  meal,
  order,
  createdAt: ++created,
});

describe('entryKey', () => {
  it('normaliza y saca la puntuación final', () => {
    expect(entryKey('  Tostada con PALTA. ')).toBe('tostada con palta');
    expect(entryKey('Café')).toBe('cafe');
  });
});

describe('suggest', () => {
  const today = '2026-12-09';
  const entries = [
    e('Tostada con palta', '2026-12-08'),
    e('tostada con palta', '2026-12-07'),
    e('Tostada con queso', '2026-12-09'),
    e('Avena con banana', '2026-09-01'),
    e('Avena con banana', '2026-09-02'),
    e('Avena con banana', '2026-09-03'),
    e('Café con leche', '2026-12-09'),
  ];

  it('filtra por palabras en cualquier orden y sin tildes', () => {
    expect(suggest('palta tos', entries, today).map((s) => s.text)).toEqual(['tostada con palta']);
    expect(suggest('cafe', entries, today).map((s) => s.text)).toEqual(['Café con leche']);
  });

  it('agrupa la misma comida, usa el texto más reciente y cuenta los usos', () => {
    expect(suggest('tostada', entries, today)).toEqual([
      { key: 'tostada con palta', text: 'tostada con palta', count: 2, lastDate: '2026-12-08' },
      { key: 'tostada con queso', text: 'Tostada con queso', count: 1, lastDate: '2026-12-09' },
    ]);
  });

  it('lo reciente le gana a lo frecuente pero viejo', () => {
    // 3 usos hace ~3 meses pesan menos que un solo uso de hoy.
    const keys = suggest('con', entries, today).map((s) => s.key);
    expect(keys[0]).toBe('tostada con palta');
    expect(keys.at(-1)).toBe('avena con banana');
  });

  it('sin texto devuelve las más usadas, con límite', () => {
    expect(suggest('', entries, today, 2)).toHaveLength(2);
  });
});

describe('searchEntries', () => {
  it('agrupa por día y comida, lo más reciente primero', () => {
    const entries = [
      e('Pescado al horno', '2026-11-20', 'cena'),
      e('Ensalada', '2026-12-01', 'almuerzo'),
      e('pescado con arroz', '2026-12-01', 'almuerzo'),
      e('Pescado', '2026-12-01', 'desayuno'),
    ];
    expect(searchEntries('PESCADO', entries)).toEqual([
      { date: '2026-12-01', meal: 'desayuno', texts: ['Pescado'] },
      { date: '2026-12-01', meal: 'almuerzo', texts: ['pescado con arroz'] },
      { date: '2026-11-20', meal: 'cena', texts: ['Pescado al horno'] },
    ]);
    expect(searchEntries('  ', entries)).toEqual([]);
  });
});

describe('byMeal', () => {
  it('ordena por comida y orden de carga', () => {
    const groups = byMeal([e('b', 'd', 'cena', 2), e('a', 'd', 'cena', 1), e('x', 'd', 'desayuno', 0)]);
    expect(groups.cena.map((x) => x.text)).toEqual(['a', 'b']);
    expect(groups.desayuno).toHaveLength(1);
    expect(groups.snack).toEqual([]);
  });
});
