import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import {
  addEntries,
  copyMeal,
  deleteEntry,
  listDayEntries,
  listEntriesBetween,
  listFavorites,
  saveDayNote,
  saveFavorite,
  updateEntry,
} from './meals';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const texts = async (date: string) =>
  (await listDayEntries(date)).sort((a, b) => a.meal.localeCompare(b.meal) || a.order - b.order).map((e) => [e.meal, e.text, e.order]);

describe('entradas de comidas', () => {
  it('agrega en orden, con clave normalizada, ignorando vacías', async () => {
    await addEntries('2026-12-09', 'desayuno', ['Café', '  ', 'Tostada con palta.']);
    await addEntries('2026-12-09', 'desayuno', ['Banana']);
    const entries = await listDayEntries('2026-12-09');
    expect(entries.map((e) => [e.text, e.key, e.order])).toEqual([
      ['Café', 'cafe', 0],
      ['Tostada con palta.', 'tostada con palta', 1],
      ['Banana', 'banana', 2],
    ]);
  });

  it('edita, mueve al final de otra comida y elimina', async () => {
    await addEntries('2026-12-09', 'almuerzo', ['Milanesa']);
    await addEntries('2026-12-09', 'cena', ['Sopa']);
    const milanesa = (await listDayEntries('2026-12-09')).find((e) => e.text === 'Milanesa')!;
    await updateEntry(milanesa.id!, { text: 'Milanesa con puré', meal: 'cena' });
    expect(await texts('2026-12-09')).toEqual([
      ['cena', 'Sopa', 0],
      ['cena', 'Milanesa con puré', 1],
    ]);
    await deleteEntry(milanesa.id!);
    expect(await texts('2026-12-09')).toEqual([['cena', 'Sopa', 0]]);
  });

  it('copia una comida de otro día y lista por rango de fechas', async () => {
    await addEntries('2026-12-08', 'desayuno', ['Avena', 'Café']);
    expect(await copyMeal('2026-12-08', '2026-12-09', 'desayuno')).toBe(2);
    expect(await texts('2026-12-09')).toEqual([
      ['desayuno', 'Avena', 0],
      ['desayuno', 'Café', 1],
    ]);
    expect(await listEntriesBetween('2026-12-08', '2026-12-09')).toHaveLength(4);
  });
});

describe('favoritas y nota del día', () => {
  it('guarda favoritas y la nota; una nota vacía se borra', async () => {
    await saveFavorite(' Desayuno de siempre ', 'desayuno', ['Avena', 'Café']);
    expect(await listFavorites()).toMatchObject([{ name: 'Desayuno de siempre', meal: 'desayuno', entries: ['Avena', 'Café'] }]);

    await saveDayNote('2026-12-09', 'Cumpleaños');
    expect(await db.dayNotes.get('2026-12-09')).toEqual({ date: '2026-12-09', text: 'Cumpleaños' });
    await saveDayNote('2026-12-09', '  ');
    expect(await db.dayNotes.get('2026-12-09')).toBeUndefined();
  });
});
