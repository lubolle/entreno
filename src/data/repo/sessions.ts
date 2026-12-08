import { db } from '../db';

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
