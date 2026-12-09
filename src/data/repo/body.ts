import { db } from '../db';
import type { BodyWeight, DailyCheckin } from '../types';

// ---- Peso corporal (R9) ----

/** Todos los registros, del más viejo al más nuevo (la fecha es la clave). */
export async function listWeights(): Promise<BodyWeight[]> {
  return db.bodyWeights.toArray();
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Un registro por día: si ya existe, se reemplaza (R9.1). IMC y % de grasa son opcionales (R9.6). */
export async function saveWeight(date: string, kg: number, extra: { bmi?: number; bodyFatPct?: number } = {}): Promise<void> {
  await db.bodyWeights.put({
    date,
    kg: round1(kg),
    ...(extra.bmi !== undefined && { bmi: round1(extra.bmi) }),
    ...(extra.bodyFatPct !== undefined && { bodyFatPct: round1(extra.bodyFatPct) }),
    createdAt: Date.now(),
  });
}

export async function deleteWeight(date: string): Promise<void> {
  await db.bodyWeights.delete(date);
}

// ---- Check-in diario (R12) ----

export async function listCheckins(): Promise<DailyCheckin[]> {
  return db.checkins.toArray();
}

type CheckinFields = Omit<DailyCheckin, 'date' | 'updatedAt'>;

/**
 * Guarda campos del check-in de un día por separado (R12.1); `undefined` borra ese campo.
 * Si el día queda sin ningún dato, se elimina el registro.
 */
export async function saveCheckin(date: string, patch: Partial<CheckinFields>): Promise<void> {
  await db.transaction('rw', db.checkins, async () => {
    const current = (await db.checkins.get(date)) ?? { date, updatedAt: 0 };
    const merged: DailyCheckin = { ...current, ...patch, updatedAt: Date.now() };
    for (const key of Object.keys(merged) as (keyof DailyCheckin)[]) if (merged[key] === undefined) delete merged[key];
    if (merged.note !== undefined && !merged.note.trim()) delete merged.note;

    const empty = merged.sleep === undefined && merged.energy === undefined && merged.proteinPortions === undefined && !merged.note;
    if (empty) await db.checkins.delete(date);
    else await db.checkins.put(merged);
  });
}
