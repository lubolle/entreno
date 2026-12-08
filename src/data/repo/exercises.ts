import { normalize } from '../../domain/normalize';
import { db } from '../db';

/** Devuelve el ejercicio con ese nombre (o alias) normalizado; si no existe, lo crea (R5.1). Usar dentro de una transacción. */
export async function getOrCreateExerciseId(name: string): Promise<number> {
  const key = normalize(name);
  const existing = (await db.exercises.where('key').equals(key).first()) ?? (await db.exercises.where('aliases').equals(key).first());
  if (existing?.id !== undefined) return existing.id;
  // Con '++id' Dexie siempre asigna la clave; el tipo la marca opcional porque el objeto entra sin id.
  return (await db.exercises.add({ name: name.trim(), key, aliases: [] }))!;
}
