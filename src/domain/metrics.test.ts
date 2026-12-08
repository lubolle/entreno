import { describe, expect, it } from 'vitest';
import type { Day, ItemResult, Session } from '../data/types';
import { draftItem } from './importDay';
import { dayProgress, e1rm, exerciseHistory, exerciseRecords } from './metrics';

const items = [
  { ...draftItem('Core', 'Turkish Get-Up', '3x2 por lado', 'KB 16 kg'), uid: 'a', exerciseId: 1 },
  { ...draftItem('Fuerza', 'Swing', '5x10', 'KB 24 kg'), uid: 'b', exerciseId: 2 },
];
const day: Day = { id: 1, month: '2026-12', name: 'Día 1', order: 0, items, importedAt: 0, sourceText: '' };

const result = (uid: string, exerciseId: number, extra: Partial<ItemResult>): ItemResult => ({
  itemUid: uid,
  exerciseId,
  status: 'done',
  asPlanned: false,
  ...extra,
});

function session(id: number, date: string, results: ItemResult[], finished = true): Session {
  return {
    id,
    dayId: 1,
    month: date.slice(0, 7),
    number: id,
    date,
    startedAt: id,
    ...(finished && { finishedAt: id + 1 }),
    results,
    exerciseIds: [...new Set(results.map((r) => r.exerciseId))],
  };
}

describe('e1rm', () => {
  it('usa Epley y devuelve la carga con 1 rep', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 2);
    expect(e1rm(100, 0)).toBe(0);
  });
});

describe('exerciseHistory y exerciseRecords', () => {
  const sessions = [
    session(2, '2026-12-08', [result('a', 1, { load: { kind: 'kg', kg: [20] } })]),
    session(1, '2026-11-30', [
      result('a', 1, { sets: [{ kg: 16, reps: 2, done: true }, { kg: 16, reps: 2, done: true }] }),
      result('b', 2, { status: 'skipped' }),
    ]),
    session(3, '2026-12-15', [result('a', 1, { status: 'pending' })]),
    session(4, '2026-12-20', [result('a', 1, { load: { kind: 'kg', kg: [24] } })], false),
  ];

  it('ordena por fecha, solo finalizadas y sin pendientes, entre meses', () => {
    const points = exerciseHistory(1, sessions, new Map([[1, 'Día 1']]));
    expect(points.map((p) => [p.date, p.month, p.kg, p.text, p.dayName])).toEqual([
      ['2026-11-30', '2026-11', 16, '16 kg · 2/2', 'Día 1'],
      ['2026-12-08', '2026-12', 20, '20 kg', 'Día 1'],
    ]);
  });

  it('calcula récords de carga, e1RM y volumen', () => {
    const records = exerciseRecords(exerciseHistory(1, sessions, new Map()));
    expect(records.maxKg).toEqual({ kg: 20, date: '2026-12-08' });
    expect(records.maxE1rm).toMatchObject({ kg: 16, reps: 2, date: '2026-11-30' });
    expect(records.maxE1rm!.value).toBeCloseTo(17.07, 2);
    expect(records.maxVolume).toEqual({ value: 64, date: '2026-11-30' });
  });

  it('sin historial no hay récords', () => {
    expect(exerciseRecords([])).toEqual({});
  });
});

describe('dayProgress', () => {
  it('cuenta sesiones finalizadas e ítems hechos', () => {
    const sessions = [
      session(1, '2026-12-01', [result('a', 1, {}), result('b', 2, { status: 'partial' })]),
      session(2, '2026-12-08', [result('a', 1, {}), result('b', 2, {})]),
      session(3, '2026-12-15', [result('a', 1, {})], false),
    ];
    expect(dayProgress(day, sessions)).toEqual({ sessions: 2, lastDate: '2026-12-08', done: 3, total: 4 });
    expect(dayProgress(day, [])).toEqual({ sessions: 0, done: 0, total: 0 });
  });
});
