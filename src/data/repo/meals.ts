import { entryKey } from '../../domain/meals';
import { db } from '../db';
import type { FavoriteMeal, Meal, MealEntry } from '../types';

export async function listDayEntries(date: string): Promise<MealEntry[]> {
  return db.mealEntries.where('date').equals(date).toArray();
}

export async function listEntriesBetween(from: string, to: string): Promise<MealEntry[]> {
  return db.mealEntries.where('date').between(from, to, true, true).toArray();
}

/** Todas las entradas, para autocompletar y buscar en el historial. */
export async function listAllEntries(): Promise<MealEntry[]> {
  return db.mealEntries.toArray();
}

async function nextOrder(date: string, meal: Meal): Promise<number> {
  const entries = await db.mealEntries.where('[date+meal]').equals([date, meal]).toArray();
  return entries.reduce((max, e) => Math.max(max, e.order + 1), 0);
}

/** Agrega entradas de texto libre a una comida (R7.3); ignora las vacías. */
export async function addEntries(date: string, meal: Meal, texts: string[]): Promise<void> {
  await db.transaction('rw', db.mealEntries, async () => {
    let order = await nextOrder(date, meal);
    const now = Date.now();
    for (const raw of texts) {
      const text = raw.trim();
      if (text) await db.mealEntries.add({ date, meal, text, key: entryKey(text), order: order++, createdAt: now });
    }
  });
}

/** Edita el texto o mueve la entrada a otra comida, al final (R7.5). */
export async function updateEntry(id: number, patch: { text?: string; meal?: Meal }): Promise<void> {
  await db.transaction('rw', db.mealEntries, async () => {
    const entry = await db.mealEntries.get(id);
    if (!entry) return;
    const changes: Partial<MealEntry> = {};
    if (patch.text !== undefined && patch.text.trim()) Object.assign(changes, { text: patch.text.trim(), key: entryKey(patch.text) });
    if (patch.meal && patch.meal !== entry.meal) Object.assign(changes, { meal: patch.meal, order: await nextOrder(entry.date, patch.meal) });
    await db.mealEntries.update(id, changes);
  });
}

/** Gramos de proteína fijados a mano; undefined vuelve a la estimación (R13.5c). */
export async function setProteinOverride(id: number, grams: number | undefined): Promise<void> {
  await db.mealEntries.update(id, { proteinOverride: grams });
}

export async function deleteEntry(id: number): Promise<void> {
  await db.mealEntries.delete(id);
}

/** "Mismo desayuno que ayer" (R7.6): agrega las entradas de esa comida de otro día. */
export async function copyMeal(fromDate: string, toDate: string, meal: Meal): Promise<number> {
  const source = (await db.mealEntries.where('[date+meal]').equals([fromDate, meal]).toArray()).sort((a, b) => a.order - b.order);
  await addEntries(toDate, meal, source.map((e) => e.text));
  return source.length;
}

// ---- Favoritas (R7.7) ----

export async function listFavorites(): Promise<FavoriteMeal[]> {
  return db.favorites.orderBy('name').toArray();
}

export async function saveFavorite(name: string, meal: Meal, entries: string[]): Promise<void> {
  await db.favorites.add({ name: name.trim(), meal, entries });
}

export async function deleteFavorite(id: number): Promise<void> {
  await db.favorites.delete(id);
}

// ---- Nota del día (R7.8) ----

export async function saveDayNote(date: string, text: string): Promise<void> {
  if (text.trim()) await db.dayNotes.put({ date, text: text.trim() });
  else await db.dayNotes.delete(date);
}
