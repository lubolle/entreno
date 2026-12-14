import { describe, expect, it } from 'vitest';
import { FOOD_SEEDS } from '../data/foodsSeed';
import type { Food } from '../data/types';
import { estimateEntry, estimateText, proteinByDay, proteinMonth, proteinTargetGrams, singular, totalProtein, weeklyAverage } from './protein';

const foods: Food[] = FOOD_SEEDS.map((f, i) => ({ ...f, id: i + 1 }));
const grams = (text: string) => estimateText(text, foods).grams;
const summary = (text: string) => estimateText(text, foods).parts.map((p) => `${p.quantity}×${p.food?.name ?? `?${p.text}`}`);

describe('singular', () => {
  it('quita plurales comunes', () => {
    expect(['huevos', 'tostadas', 'panes', 'nueces', 'yogures', 'pan', 'mas'].map(singular)).toEqual(['huevo', 'tostada', 'pan', 'nuez', 'yogur', 'pan', 'mas']);
  });
});

describe('estimateText', () => {
  it('el desayuno de siempre (R13.3)', () => {
    expect(summary('2 huevos revueltos + 2 tostadas con mantequilla de maní')).toEqual(['2×Huevo', '2×Tostada', '1×Mantequilla de maní']);
    expect(grams('2 huevos revueltos + 2 tostadas con mantequilla de maní')).toBe(22);
    expect(grams('Dos huevos revueltos')).toBe(12);
  });

  it('cantidades en palabras, fracciones y decimales', () => {
    expect(summary('media palta')).toEqual(['0.5×Palta']);
    expect(summary('½ palta')).toEqual(['0.5×Palta']);
    expect(summary('1/2 scoop de whey')).toEqual(['0.5×Proteína en polvo']);
    expect(summary('1,5 scoops de proteína')).toEqual(['1.5×Proteína en polvo']);
    expect(summary('un par de huevos')).toEqual(['2×Huevo']);
    expect(summary('3 cdas de mantequilla de mani')).toEqual(['3×Mantequilla de maní']);
  });

  it('gramos usan la proteína por 100 g', () => {
    expect(grams('150 g de pollo')).toBe(45);
    expect(grams('200gr de carne')).toBe(56);
    expect(estimateText('200 g de empanada', foods).unknown).toBe(1);
  });

  it('el sinónimo más largo gana, aunque tenga "con"', () => {
    expect(summary('tostada con dulce de leche')).toEqual(['1×Tostada', '1×Dulce de leche']);
    expect(summary('café con leche y 2 tostadas')).toEqual(['1×Café con leche', '2×Tostada']);
    expect(summary('pan lactal')).toEqual(['1×Tostada']);
    expect(summary('milanesa de pollo con puré')).toEqual(['1×Milanesa', '1×Papa']);
  });

  it('varios alimentos sin separador toman la cantidad escrita antes de cada uno', () => {
    expect(summary('2 huevos 3 tostadas')).toEqual(['2×Huevo', '3×Tostada']);
  });

  it('lo que no reconoce queda "sin dato" y no suma (R13.7)', () => {
    const est = estimateText('2 tostadas con 2 cdas de mermelada light', foods);
    expect(est.parts.map((p) => p.text)).toEqual(['2 tostadas', 'mermelada light']);
    expect(est.grams).toBe(6);
    expect(est.unknown).toBe(1);
    expect(estimateText('', foods)).toEqual({ parts: [], grams: 0, unknown: 0 });
  });

  it('aprende sinónimos nuevos', () => {
    const withAlias = foods.map((f) => (f.name === 'Yogur alto en proteína' ? { ...f, aliases: [...f.aliases, 'yogurisimo pro'] } : f));
    expect(estimateText('Yogurísimo Pro', withAlias).grams).toBe(15);
  });
});

describe('totales', () => {
  it('gramos a mano ganan (R13.5c)', () => {
    expect(estimateEntry({ text: 'algo raro', proteinOverride: 30 }, foods)).toMatchObject({ grams: 30, unknown: 0, manual: true });
  });

  it('suma el día y agrupa por fecha', () => {
    const entries = [
      { date: '2026-12-01', text: '2 huevos' },
      { date: '2026-12-01', text: 'pollo' },
      { date: '2026-12-02', text: 'medialunas' },
    ];
    expect(totalProtein(entries, foods)).toEqual({ grams: 57, unknown: 1 });
    expect(proteinByDay(entries, foods)).toEqual([
      { date: '2026-12-01', value: 57 },
      { date: '2026-12-02', value: 0 },
    ]);
    expect(proteinMonth(proteinByDay(entries, foods), '2026-12', 50)).toEqual({ avg: 29, daysLogged: 2, daysHit: 1 });
  });

  it('promedio semanal de lunes a domingo', () => {
    expect(
      weeklyAverage([
        { date: '2026-12-07', value: 100 },
        { date: '2026-12-13', value: 120 },
        { date: '2026-12-14', value: 90 },
      ]),
    ).toEqual([
      { date: '2026-12-07', value: 110 },
      { date: '2026-12-14', value: 90 },
    ]);
  });

  it('objetivo: configurado, 1,6 g/kg redondeado a 5 o 120', () => {
    expect(proteinTargetGrams(140, 80)).toBe(140);
    expect(proteinTargetGrams(null, 81.4)).toBe(130);
    expect(proteinTargetGrams(undefined, undefined)).toBe(120);
  });
});
