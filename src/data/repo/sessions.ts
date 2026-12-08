import { toISODate } from '../../domain/dates';
import { emptyResult, nextSessionNumber } from '../../domain/session';
import { db } from '../db';
import type { ItemResult, Session } from '../types';

export interface DayStats {
  count: number;
  lastDate?: string;
}

/** Sesiones finalizadas por día, para las tarjetas del mes (R3.1). */
export async function dayStats(dayIds: number[]): Promise<Map<number, DayStats>> {
  const stats = new Map<number, DayStats>(dayIds.map((id) => [id, { count: 0 }]));
  const sessions = await db.sessions.where('dayId').anyOf(dayIds).toArray();
  for (const s of sessions) {
    const entry = stats.get(s.dayId);
    if (!entry || s.finishedAt === undefined) continue;
    entry.count++;
    if (!entry.lastDate || s.date > entry.lastDate) entry.lastDate = s.date;
  }
  return stats;
}

export async function listDaySessions(dayId: number): Promise<Session[]> {
  return db.sessions.where('dayId').equals(dayId).sortBy('number');
}

/** La sesión sin finalizar, si hay (R4.7). Puede haber como mucho una. */
export async function getActiveSession(): Promise<Session | undefined> {
  return db.sessions.filter((s) => s.finishedAt === undefined).first();
}

/** Sesiones de cualquier día que incluyen alguno de esos ejercicios (para "Anterior" y récords). */
export async function sessionsWithExercises(exerciseIds: number[]): Promise<Session[]> {
  if (!exerciseIds.length) return [];
  return db.sessions.where('exerciseIds').anyOf(exerciseIds).distinct().toArray();
}

export class ActiveSessionError extends Error {
  constructor(readonly session: Session) {
    super('Ya hay una sesión en curso');
  }
}

/** Inicia la siguiente sesión del día (R4.1). Falla si ya hay otra en curso. */
export async function startSession(dayId: number, date = toISODate()): Promise<number> {
  return db.transaction('rw', db.days, db.sessions, async () => {
    const active = await getActiveSession();
    if (active) throw new ActiveSessionError(active);
    const day = await db.days.get(dayId);
    if (!day) throw new Error('El día no existe');
    const id = await db.sessions.add({
      dayId,
      month: day.month,
      number: nextSessionNumber(await listDaySessions(dayId)),
      date,
      startedAt: Date.now(),
      results: day.items.map(emptyResult),
      exerciseIds: [...new Set(day.items.map((i) => i.exerciseId))],
    });
    return id!;
  });
}

/** Reemplaza el resultado de un ítem; cada toque se guarda al momento (R4.7). */
export async function saveResult(sessionId: number, result: ItemResult): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return;
    const others = session.results.filter((r) => r.itemUid !== result.itemUid);
    const results = [...others, result];
    await db.sessions.update(sessionId, { results, exerciseIds: [...new Set(results.map((r) => r.exerciseId))] });
  });
}

/** Renumera S1…SN de un día por fecha y hora de inicio. */
async function renumber(dayId: number): Promise<void> {
  const sessions = (await listDaySessions(dayId)).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  await Promise.all(sessions.map((s, i) => (s.number === i + 1 ? undefined : db.sessions.update(s.id!, { number: i + 1 }))));
}

export async function updateSessionInfo(sessionId: number, patch: Partial<Pick<Session, 'notes' | 'date'>>): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return;
    await db.sessions.update(sessionId, patch);
    if (patch.date && patch.date !== session.date) await renumber(session.dayId);
  });
}

export async function finishSession(sessionId: number): Promise<void> {
  await db.sessions.update(sessionId, { finishedAt: Date.now() });
}

/** Descarta (en curso) o elimina (finalizada) una sesión y renumera las demás (R4.9). */
export async function deleteSession(sessionId: number): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return;
    await db.sessions.delete(sessionId);
    await renumber(session.dayId);
  });
}
