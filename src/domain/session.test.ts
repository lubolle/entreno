import { describe, expect, it } from 'vitest';
import type { ItemResult, PlanItem, Session } from '../data/types';
import { draftItem } from './importDay';
import {
  applySets,
  formatResult,
  gridColumns,
  nextSessionNumber,
  prefillSets,
  previousResult,
  restAfterSet,
  restSeconds,
  resultMaxKg,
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

const pending = (i: PlanItem, extra: Partial<ItemResult> = {}): ItemResult => ({
  itemUid: i.uid,
  exerciseId: i.exerciseId,
  status: 'pending',
  asPlanned: false,
  ...extra,
});

const planSets = (done: boolean) => Array.from({ length: 4 }, () => ({ kg: 16, reps: 5, done }));

describe('toggleOk', () => {
  it('marca hecho y completa todas las series del plan con la carga base', () => {
    const ok = toggleOk(pending(clean, { note: 'n' }), clean);
    expect(ok).toEqual({
      itemUid: 'a',
      exerciseId: 1,
      status: 'done',
      asPlanned: true,
      load: clean.baseLoad,
      note: 'n',
      sets: planSets(true),
    });
  });

  it('deshacer vuelve a pendiente y desmarca las series conservando sus valores', () => {
    const undone = toggleOk(toggleOk(pending(clean, { note: 'n' }), clean), clean);
    expect(undone).toMatchObject({ status: 'pending', asPlanned: false, note: 'n', sets: planSets(false) });
  });

  it('con series ya editadas las completa conservando los valores (hecho con cambios)', () => {
    const edited = pending(clean, { sets: [{ kg: 20, reps: 5, done: true }, ...planSets(false).slice(1)] });
    const ok = toggleOk(edited, clean);
    expect(ok.status).toBe('done');
    expect(ok.asPlanned).toBe(false);
    expect(ok.sets?.map((s) => [s.kg, s.done])).toEqual([
      [20, true],
      [16, true],
      [16, true],
      [16, true],
    ]);
  });

  it('después de "Cambiar" a otra carga, OK la usa y no queda como "según lo planeado"', () => {
    const changed = pending(clean, { load: { kind: 'kg', kg: [12], equipment: 'KB' } });
    const ok = toggleOk(changed, clean);
    expect(ok).toMatchObject({ status: 'done', asPlanned: false, load: changed.load });
    expect(ok.sets?.every((s) => s.kg === 12 && s.done)).toBe(true);
  });

  it('sobre un ítem hecho con cambios, lo vuelve a pendiente', () => {
    expect(toggleOk(done(clean, [12]), clean).status).toBe('pending');
  });
});

describe('applySets', () => {
  it('completar las series indicadas como el plan deja el ítem en OK', () => {
    const result = applySets(pending(clean), clean, planSets(true));
    expect(result).toMatchObject({ status: 'done', asPlanned: true, load: clean.baseLoad });
  });

  it('completar con otros valores deja "hecho con cambios" y la carga sale de las series', () => {
    const sets = [...planSets(true).slice(0, 3), { kg: 20, reps: 4, done: true }];
    const result = applySets(toggleOk(pending(clean), clean), clean, sets);
    expect(result.status).toBe('done');
    expect(result.asPlanned).toBe(false);
    expect(result.load).toBeUndefined();
    expect(formatResult(result)).toBe('16–20 kg · 5/5/5/4');
    expect(resultMaxKg(result)).toBe(20);
  });

  it('algunas series → parcial; desmarcar todas → pendiente', () => {
    const partial = applySets(pending(clean), clean, [{ kg: 16, reps: 5, done: true }, ...planSets(false).slice(1)]);
    expect(partial.status).toBe('partial');
    expect(applySets(partial, clean, planSets(false)).status).toBe('pending');
  });

  it('si nunca se marcó una serie, respeta el estado de "Cambiar"', () => {
    const changed = done(clean, [12]);
    expect(applySets(changed, clean, planSets(false)).status).toBe('done');
  });

  it('si se quitaron series, alcanza con completar las que quedan', () => {
    expect(applySets(pending(clean), clean, planSets(true).slice(0, 3)).status).toBe('done');
  });

  it('conserva una carga doble (2 KB) que las series no representan', () => {
    const twoKb = done(thruster, [16, 16]);
    const sets = Array.from({ length: 4 }, () => ({ kg: 16, reps: 8, done: true }));
    expect(applySets(twoKb, thruster, sets).load).toEqual(twoKb.load);
  });
});

describe('descansos', () => {
  const rest = { betweenSets: 30, betweenExercises: 60 };

  it('entre series hasta la última, y entre ejercicios al completar', () => {
    const sets = planSets(false);
    sets[0].done = true;
    expect(restAfterSet(clean, sets)).toBe('sets');
    expect(restAfterSet(clean, planSets(true))).toBe('exercises');
  });

  it('la prescripción reemplaza el descanso entre series', () => {
    const paddle = item('p', 3, "4x2' (1' desc)", '');
    expect(restSeconds('sets', paddle, rest)).toBe(60);
    expect(restSeconds('sets', clean, rest)).toBe(30);
    expect(restSeconds('exercises', paddle, rest)).toBe(60);
  });
});

describe('formatResult', () => {
  it('cubre cada estado', () => {
    expect(formatResult({ itemUid: 'a', exerciseId: 1, status: 'pending', asPlanned: false })).toBe('');
    expect(formatResult(toggleOk(pending(clean), clean))).toBe('ok');
    expect(formatResult(done(clean, [16], 'solo una kb'))).toBe('16 kg · solo una kb');
    expect(formatResult(done(thruster, [16, 15]))).toBe('16 + 15 kg');
    expect(formatResult({ itemUid: 'a', exerciseId: 1, status: 'skipped', asPlanned: false, note: 'dolor' })).toBe('salteado · dolor');
    expect(
      formatResult({ itemUid: 'a', exerciseId: 1, status: 'partial', asPlanned: false, sets: [{ done: true }, { done: false }] }),
    ).toBe('parcial · 1/2 series');
    expect(
      formatResult({
        itemUid: 'a',
        exerciseId: 1,
        status: 'partial',
        asPlanned: false,
        sets: [{ kg: 16, reps: 5, done: true }, { kg: 16, reps: 5, done: false }],
      }),
    ).toBe('parcial · 16 kg · 1/2 series');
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
