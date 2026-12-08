import { describe, expect, it } from 'vitest';
import type { ItemResult, PlanItem, Session } from '../data/types';
import { draftItem } from './importDay';
import {
  formatResult,
  gridColumns,
  nextSessionNumber,
  prefillSets,
  previousResult,
  resultMaxKg,
  statusFromSets,
  summarizeSession,
  toggleOk,
} from './session';

const item = (uid: string, exerciseId: number, objective: string, load: string): PlanItem => ({
  ...draftItem('Fuerza', `Ejercicio ${uid}`, objective, load),
  uid,
  exerciseId,
});

const clean = item('a', 1, '4x5 por lado', 'KB 16 kg');
const thruster = item('b', 2, '4x8', 'KB 16 + 15 kg');

let nextId = 1;
function session(number: number, results: ItemResult[], extra: Partial<Session> = {}): Session {
  return {
    id: nextId++,
    dayId: 1,
    month: '2026-12',
    number,
    date: `2026-12-0${number}`,
    startedAt: number * 1000,
    finishedAt: number * 1000 + 3_600_000,
    results,
    exerciseIds: results.map((r) => r.exerciseId),
    ...extra,
  };
}

const done = (i: PlanItem, kg: number[], note?: string): ItemResult => ({
  itemUid: i.uid,
  exerciseId: i.exerciseId,
  status: 'done',
  asPlanned: false,
  load: { kind: 'kg', kg, equipment: 'KB' },
  ...(note && { note }),
});

describe('toggleOk', () => {
  it('marca como hecho con la carga base y deshace conservando la nota', () => {
    const ok = toggleOk({ itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false, note: 'n' }, clean);
    expect(ok).toEqual({ itemUid: 'a', exerciseId: 1, status: 'done', asPlanned: true, load: clean.baseLoad, note: 'n' });
    expect(toggleOk(ok, clean)).toEqual({ itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false, note: 'n' });
  });

  it('sobre un resultado cambiado vuelve a "según lo planeado"', () => {
    expect(toggleOk(done(clean, [12]), clean)).toMatchObject({ asPlanned: true, load: clean.baseLoad });
  });
});

describe('formatResult', () => {
  it('cubre cada estado', () => {
    expect(formatResult({ itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false })).toBe('');
    expect(formatResult(toggleOk({ itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false }, clean))).toBe('ok');
    expect(formatResult(done(clean, [16], 'solo una kb'))).toBe('16 kg · solo una kb');
    expect(formatResult(done(thruster, [16, 15]))).toBe('16 + 15 kg');
    expect(formatResult({ itemUid: 'a', exerciseId: 1, status: 'skipped', asPlanned: false, note: 'dolor' })).toBe('salteado · dolor');
    expect(
      formatResult({ itemUid: 'a', exerciseId: 1, status: 'partial', asPlanned: false, sets: [{ done: true }, { done: false }] }),
    ).toBe('parcial · 1/2 series');
  });
});

describe('previousResult', () => {
  it('busca hacia atrás salteando los pendientes', () => {
    const s1 = session(1, [done(clean, [12])]);
    const s2 = session(2, [{ itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false }]);
    const s3 = session(3, []);
    expect(previousResult([s1, s2, s3], s3, clean)?.session.number).toBe(1);
    expect(previousResult([s1, s2, s3], s1, clean)).toBeUndefined();
  });

  it('si el uid cambió, usa el mismo ejercicio', () => {
    const s1 = session(1, [{ ...done(clean, [12]), itemUid: 'viejo' }]);
    const s2 = session(2, []);
    expect(previousResult([s1, s2], s2, clean)?.result.load).toEqual({ kind: 'kg', kg: [12], equipment: 'KB' });
  });
});

describe('series', () => {
  it('precarga desde la prescripción y la carga', () => {
    const pending: ItemResult = { itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false };
    expect(prefillSets(clean, pending)).toEqual(Array(4).fill({ kg: 16, reps: 5, done: false }));
    expect(prefillSets(item('p', 3, "4x2' (1' desc)", 'Resistencia media'), pending)).toEqual(
      Array(4).fill({ seconds: 120, done: false }),
    );
    expect(prefillSets(item('s', 4, '', ''), pending)).toEqual([{ done: false }]);
  });

  it('respeta las series ya cargadas y una carga cambiada', () => {
    const sets = [{ kg: 20, reps: 3, done: true }];
    expect(prefillSets(clean, { ...done(clean, [12]), sets })).toBe(sets);
    expect(prefillSets(clean, done(clean, [12]))[0].kg).toBe(12);
  });

  it('deriva el estado', () => {
    expect(statusFromSets([{ done: true }, { done: true }])).toBe('done');
    expect(statusFromSets([{ done: true }, { done: false }])).toBe('partial');
    expect(statusFromSets([{ done: false }])).toBe('pending');
  });

  it('resultMaxKg considera carga y series hechas', () => {
    expect(resultMaxKg({ ...done(clean, [16]), sets: [{ kg: 20, done: true }, { kg: 24, done: false }] })).toBe(20);
    expect(resultMaxKg({ ...done(clean, [16]), status: 'skipped' })).toBeUndefined();
  });
});

describe('summarizeSession', () => {
  it('cuenta estados, detecta subas contra la sesión anterior y récords contra todo el historial', () => {
    const otherDay = { ...session(1, [done(clean, [20])]), dayId: 2, date: '2026-11-20' };
    const s1 = session(1, [done(clean, [12]), done(thruster, [16, 15])]);
    const s2 = session(2, [done(clean, [16]), done(thruster, [16, 16])], { finishedAt: 2000 + 45 * 60000 });

    const summary = summarizeSession(s2, [clean, thruster], [s1, s2], [otherDay, s1, s2]);
    expect(summary).toMatchObject({ done: 2, partial: 0, skipped: 0, pending: 0, durationMin: 45 });
    expect(summary.increases).toEqual([{ uid: 'a', name: 'Ejercicio a', from: 12, to: 16 }]);
    // Clean: 16 < 20 del otro día → no es récord. Thruster: 16 = 16 → no es récord.
    expect(summary.records).toEqual([]);

    const s3 = session(3, [done(clean, [24])]);
    expect(summarizeSession(s3, [clean, thruster], [s1, s2, s3], [otherDay, s1, s2, s3])).toMatchObject({
      done: 1,
      pending: 1,
      records: [{ uid: 'a', name: 'Ejercicio a', kg: 24 }],
    });
  });

  it('sin historial previo no hay récord', () => {
    const s1 = session(1, [done(clean, [16])]);
    expect(summarizeSession(s1, [clean], [s1], [s1]).records).toEqual([]);
  });
});

describe('numeración y grilla', () => {
  it('siguiente número', () => {
    expect(nextSessionNumber([])).toBe(1);
    expect(nextSessionNumber([{ number: 1 }, { number: 3 }])).toBe(4);
  });

  it('al menos minColumns columnas, más si hay más sesiones', () => {
    const s = [session(1, []), session(2, [])];
    expect(gridColumns(s, 4).map((c) => [c.number, c.session?.number])).toEqual([
      [1, 1],
      [2, 2],
      [3, undefined],
      [4, undefined],
    ]);
    expect(gridColumns([...s, session(5, [])], 4)).toHaveLength(5);
  });
});
