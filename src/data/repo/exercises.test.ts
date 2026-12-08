import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { draftItem } from '../../domain/importDay';
import { db } from '../db';
import { saveImportedDay } from './days';
import { getOrCreateExerciseId, mergeExercises } from './exercises';
import { finishSession, saveResult, startSession } from './sessions';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('mergeExercises', () => {
  it('pasa ítems, resultados y nombre a alias del ejercicio destino', async () => {
    const dayId = await saveImportedDay({
      month: '2026-12',
      name: 'Día 1',
      items: [draftItem('Core', 'TGU', '3x2', 'KB 16 kg'), draftItem('Core', 'Swing', '5x10', 'KB 24 kg')],
      sourceText: '',
    });
    const [tgu, swing] = (await db.days.get(dayId))!.items;
    const target = await getOrCreateExerciseId('Turkish Get-Up');

    const sessionId = await startSession(dayId);
    await saveResult(sessionId, { itemUid: tgu.uid, exerciseId: tgu.exerciseId, status: 'done', asPlanned: true });
    await finishSession(sessionId);

    await mergeExercises(tgu.exerciseId, target);

    expect(await db.exercises.get(tgu.exerciseId)).toBeUndefined();
    expect((await db.exercises.get(target))!.aliases).toEqual(['tgu']);
    expect((await db.days.get(dayId))!.items.map((i) => i.exerciseId)).toEqual([target, swing.exerciseId]);
    const session = (await db.sessions.get(sessionId))!;
    expect(session.results.find((r) => r.itemUid === tgu.uid)!.exerciseId).toBe(target);
    expect(session.exerciseIds).toContain(target);
    expect(session.exerciseIds).not.toContain(tgu.exerciseId);

    // Un día nuevo con el nombre viejo se vincula al destino por alias.
    expect(await getOrCreateExerciseId('tgu')).toBe(target);
  });
});
