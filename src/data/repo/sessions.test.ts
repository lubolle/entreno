import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { draftItem } from '../../domain/importDay';
import { toggleOk } from '../../domain/session';
import { db } from '../db';
import { saveImportedDay } from './days';
import {
  ActiveSessionError,
  deleteSession,
  finishSession,
  getActiveSession,
  listDaySessions,
  saveResult,
  sessionsWithExercises,
  startSession,
  updateSessionInfo,
} from './sessions';
import { DEFAULT_SETTINGS, getSettings, saveSetting } from './settings';

let dayId: number;

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  dayId = await saveImportedDay({
    month: '2026-12',
    name: 'Día 1',
    items: [draftItem('Core', 'Turkish Get-Up', '3x2 por lado', 'KB 16 kg'), draftItem('Metcon', "EMOM 12'", '', 'KB 16 kg')],
    sourceText: '',
  });
});

describe('sesiones', () => {
  it('inicia con resultados pendientes, numera y permite una sola en curso', async () => {
    const id = await startSession(dayId, '2026-12-01');
    const session = (await db.sessions.get(id))!;
    expect(session).toMatchObject({ number: 1, month: '2026-12', date: '2026-12-01' });
    expect(session.results.map((r) => r.status)).toEqual(['pending', 'pending']);
    expect(session.exerciseIds).toHaveLength(2);
    expect((await getActiveSession())?.id).toBe(id);

    await expect(startSession(dayId)).rejects.toBeInstanceOf(ActiveSessionError);

    await finishSession(id);
    expect(await getActiveSession()).toBeUndefined();
    expect((await db.sessions.get(await startSession(dayId)))!.number).toBe(2);
  });

  it('guarda resultados al momento', async () => {
    const id = await startSession(dayId);
    const day = (await db.days.get(dayId))!;
    const session = (await db.sessions.get(id))!;
    await saveResult(id, toggleOk(session.results[0], day.items[0]));
    const after = (await db.sessions.get(id))!;
    expect(after.results.find((r) => r.itemUid === day.items[0].uid)).toMatchObject({ status: 'done', asPlanned: true });
    expect(after.results).toHaveLength(2);
    expect(await sessionsWithExercises([day.items[0].exerciseId])).toHaveLength(1);
  });

  it('al eliminar o cambiar fechas renumera por fecha', async () => {
    const ids: number[] = [];
    for (const date of ['2026-12-01', '2026-12-05', '2026-12-09']) {
      const id = await startSession(dayId, date);
      await finishSession(id);
      ids.push(id);
    }
    await deleteSession(ids[0]);
    expect((await listDaySessions(dayId)).map((s) => [s.date, s.number])).toEqual([
      ['2026-12-05', 1],
      ['2026-12-09', 2],
    ]);

    await updateSessionInfo(ids[2], { date: '2026-12-02', notes: 'cargada tarde' });
    expect((await listDaySessions(dayId)).map((s) => [s.date, s.number, s.notes])).toEqual([
      ['2026-12-02', 1, 'cargada tarde'],
      ['2026-12-05', 2, undefined],
    ]);
  });
});

describe('ajustes', () => {
  it('devuelve los valores por defecto y los guardados', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    await saveSetting('sessionColumns', 5);
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, sessionColumns: 5 });
  });
});
