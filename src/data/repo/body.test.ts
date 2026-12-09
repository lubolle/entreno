import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { deleteWeight, listCheckins, listWeights, saveCheckin, saveWeight } from './body';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('peso corporal', () => {
  it('un registro por día, ordenado por fecha, con un decimal', async () => {
    await saveWeight('2026-12-09', 81.26);
    await saveWeight('2026-12-01', 82);
    await saveWeight('2026-12-09', 81.4);
    expect((await listWeights()).map((w) => [w.date, w.kg])).toEqual([
      ['2026-12-01', 82],
      ['2026-12-09', 81.4],
    ]);
    await saveWeight('2026-12-09', 81.4, { bmi: 24.08, bodyFatPct: 18.25 });
    expect((await listWeights()).at(-1)).toMatchObject({ kg: 81.4, bmi: 24.1, bodyFatPct: 18.3 });
    await saveWeight('2026-12-09', 81.4);
    expect('bodyFatPct' in (await listWeights()).at(-1)!).toBe(false);
    await deleteWeight('2026-12-01');
    expect(await listWeights()).toHaveLength(1);
  });
});

describe('check-in', () => {
  it('guarda cada campo por separado, borra con undefined y elimina el día vacío', async () => {
    await saveCheckin('2026-12-09', { sleep: 4 });
    await saveCheckin('2026-12-09', { proteinPortions: 0 });
    let [c] = await listCheckins();
    expect(c).toMatchObject({ date: '2026-12-09', sleep: 4, proteinPortions: 0 });

    await saveCheckin('2026-12-09', { sleep: undefined, note: '  ' });
    [c] = await listCheckins();
    expect(c.sleep).toBeUndefined();
    expect('note' in c).toBe(false);

    await saveCheckin('2026-12-09', { proteinPortions: undefined });
    expect(await listCheckins()).toEqual([]);
  });
});
