import type { DraftItem } from '../../domain/importDay';
import { normalize } from '../../domain/normalize';
import { assignUids, newUid } from '../../domain/plan';
import { db } from '../db';
import type { Day, PlanItem } from '../types';
import { getOrCreateExerciseId } from './exercises';

export async function listDays(month: string): Promise<Day[]> {
  return db.days.where('month').equals(month).sortBy('order');
}

export async function findDayByName(month: string, name: string): Promise<Day | undefined> {
  const key = normalize(name);
  return (await listDays(month)).find((d) => normalize(d.name) === key);
}

async function link<T extends DraftItem>(items: T[]): Promise<(T & { exerciseId: number })[]> {
  const linked: (T & { exerciseId: number })[] = [];
  for (const item of items) linked.push({ ...item, exerciseId: await getOrCreateExerciseId(item.name) });
  return linked;
}

interface ImportInput {
  month: string;
  name: string;
  items: DraftItem[];
  sourceText: string;
  /** Día a reemplazar (R1.9): conserva su id y sus sesiones. */
  replaceDayId?: number;
}

export async function saveImportedDay({ month, name, items, sourceText, replaceDayId }: ImportInput): Promise<number> {
  return db.transaction('rw', db.days, db.exercises, async () => {
    const linked = await link(items);
    const previous = replaceDayId !== undefined ? await db.days.get(replaceDayId) : undefined;

    if (previous?.id !== undefined) {
      await db.days.update(previous.id, {
        name: name.trim(),
        items: assignUids(linked, previous.items),
        sourceText,
        importedAt: Date.now(),
      });
      return previous.id;
    }

    const days = await listDays(month);
    const id = await db.days.add({
      month,
      name: name.trim(),
      order: days.reduce((max, d) => Math.max(max, d.order + 1), 0),
      items: assignUids(linked, []),
      importedAt: Date.now(),
      sourceText,
    });
    return id!;
  });
}

/** Guarda la edición manual de un día (R2.5). Los ítems existentes conservan su uid. */
export async function saveDayItems(dayId: number, name: string, items: (DraftItem & { uid?: string })[]): Promise<void> {
  await db.transaction('rw', db.days, db.exercises, async () => {
    const linked = await link(items);
    const planItems: PlanItem[] = linked.map((item) => ({ ...item, uid: item.uid ?? newUid() }));
    await db.days.update(dayId, { name: name.trim(), items: planItems });
  });
}

/** Elimina el día y sus sesiones. */
export async function deleteDay(dayId: number): Promise<void> {
  await db.transaction('rw', db.days, db.sessions, async () => {
    await db.sessions.where('dayId').equals(dayId).delete();
    await db.days.delete(dayId);
  });
}
