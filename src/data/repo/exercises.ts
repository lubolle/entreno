import { normalize } from '../../domain/normalize';
import { db } from '../db';
import type { Exercise } from '../types';

/** Devuelve el ejercicio con ese nombre (o alias) normalizado; si no existe, lo crea (R5.1). Usar dentro de una transacción. */
export async function getOrCreateExerciseId(name: string): Promise<number> {
  const key = normalize(name);
  const existing = (await db.exercises.where('key').equals(key).first()) ?? (await db.exercises.where('aliases').equals(key).first());
  if (existing?.id !== undefined) return existing.id;
  // Con '++id' Dexie siempre asigna la clave; el tipo la marca opcional porque el objeto entra sin id.
  return (await db.exercises.add({ name: name.trim(), key, aliases: [] }))!;
}

export async function listExercises(): Promise<Exercise[]> {
  return db.exercises.orderBy('key').toArray();
}

/**
 * Une `fromId` dentro de `intoId` (R5.1): el nombre de `fromId` y sus alias pasan a ser alias de `intoId`,
 * y los ítems del plan y los resultados de las sesiones apuntan a `intoId`.
 */
export async function mergeExercises(fromId: number, intoId: number): Promise<void> {
  if (fromId === intoId) return;
  await db.transaction('rw', db.exercises, db.days, db.sessions, async () => {
    const from = await db.exercises.get(fromId);
    const into = await db.exercises.get(intoId);
    if (!from || !into) throw new Error('El ejercicio no existe');

    await db.exercises.update(intoId, { aliases: [...new Set([...into.aliases, from.key, ...from.aliases])] });
    await db.exercises.delete(fromId);

    await db.days.toCollection().modify((day) => {
      for (const item of day.items) if (item.exerciseId === fromId) item.exerciseId = intoId;
    });
    await db.sessions
      .where('exerciseIds')
      .equals(fromId)
      .modify((session) => {
        for (const r of session.results) if (r.exerciseId === fromId) r.exerciseId = intoId;
        session.exerciseIds = [...new Set(session.results.map((r) => r.exerciseId))];
      });
  });
}
