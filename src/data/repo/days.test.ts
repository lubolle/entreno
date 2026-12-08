import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import sample from '../../test/fixtures/dia-ejemplo.tsv?raw';
import { draftItem, importDay } from '../../domain/importDay';
import { db } from '../db';
import { deleteDay, findDayByName, listDays, saveDayItems, saveImportedDay } from './days';
import { dayStats } from './sessions';

function sampleItems() {
  const result = importDay(sample);
  if (!result.ok) throw new Error(result.error);
  return result.items;
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('saveImportedDay', () => {
  it('guarda el día con ítems vinculados a ejercicios', async () => {
    const id = await saveImportedDay({ month: '2026-12', name: 'Día 1', items: sampleItems(), sourceText: sample });
    const day = (await db.days.get(id))!;
    expect(day.items).toHaveLength(7);
    expect(day.order).toBe(0);
    expect(new Set(day.items.map((i) => i.uid)).size).toBe(7);
    expect(await db.exercises.count()).toBe(7);
  });

  it('reutiliza ejercicios entre días aunque cambien mayúsculas o tildes', async () => {
    await saveImportedDay({ month: '2026-12', name: 'Día 1', items: [draftItem('Core', 'Turkish Get-Up', '', '')], sourceText: '' });
    await saveImportedDay({ month: '2027-01', name: 'Día 1', items: [draftItem('Core', 'turkish  get-up', '', '')], sourceText: '' });
    expect(await db.exercises.count()).toBe(1);
  });

  it('ordena los días del mes y los encuentra por nombre', async () => {
    await saveImportedDay({ month: '2026-12', name: 'Día 1', items: sampleItems(), sourceText: '' });
    await saveImportedDay({ month: '2026-12', name: 'Día 2', items: sampleItems(), sourceText: '' });
    expect((await listDays('2026-12')).map((d) => [d.name, d.order])).toEqual([
      ['Día 1', 0],
      ['Día 2', 1],
    ]);
    expect((await findDayByName('2026-12', 'dia 2'))?.name).toBe('Día 2');
    expect(await listDays('2027-01')).toEqual([]);
  });

  it('al reemplazar conserva el id y los uid de los ejercicios que siguen', async () => {
    const id = await saveImportedDay({ month: '2026-12', name: 'Día 1', items: sampleItems(), sourceText: 'v1' });
    const before = (await db.days.get(id))!;

    const changed = [...sampleItems().slice(0, 3), draftItem('Core', 'Plancha', '3x30s', '')];
    const sameId = await saveImportedDay({ month: '2026-12', name: 'Día 1', items: changed, sourceText: 'v2', replaceDayId: id });
    const after = (await db.days.get(id))!;

    expect(sameId).toBe(id);
    expect(await db.days.count()).toBe(1);
    expect(after.sourceText).toBe('v2');
    expect(after.items.slice(0, 3).map((i) => i.uid)).toEqual(before.items.slice(0, 3).map((i) => i.uid));
    expect(before.items.map((i) => i.uid)).not.toContain(after.items[3].uid);
  });
});

describe('saveDayItems', () => {
  it('renombra, conserva uids existentes y crea los nuevos', async () => {
    const id = await saveImportedDay({ month: '2026-12', name: 'Día 1', items: sampleItems(), sourceText: '' });
    const day = (await db.days.get(id))!;
    const [first] = day.items;

    await saveDayItems(id, 'Potencia y fuerza', [{ ...first, objective: '5x5' }, draftItem('Fuerza', 'Swing', '', '')]);
    const after = (await db.days.get(id))!;
    expect(after.name).toBe('Potencia y fuerza');
    expect(after.items).toHaveLength(2);
    expect(after.items[0].uid).toBe(first.uid);
    expect(after.items[1].uid).toBeTruthy();
  });
});

describe('deleteDay y dayStats', () => {
  it('cuenta solo sesiones finalizadas y borra las sesiones del día', async () => {
    const id = await saveImportedDay({ month: '2026-12', name: 'Día 1', items: sampleItems(), sourceText: '' });
    const base = { dayId: id, month: '2026-12', startedAt: 0, results: [], exerciseIds: [] };
    await db.sessions.bulkAdd([
      { ...base, number: 1, date: '2026-12-01', finishedAt: 1 },
      { ...base, number: 2, date: '2026-12-08', finishedAt: 2 },
      { ...base, number: 3, date: '2026-12-15' },
    ]);
    expect((await dayStats([id])).get(id)).toEqual({ count: 2, lastDate: '2026-12-08' });

    await deleteDay(id);
    expect(await db.days.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
  });
});
