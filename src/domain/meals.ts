import type { Meal, MealEntry } from '../data/types';
import { daysBetween } from './dates';
import { normalize } from './normalize';

export const MEALS: { id: Meal; label: string }[] = [
  { id: 'desayuno', label: 'Desayuno' },
  { id: 'almuerzo', label: 'Almuerzo' },
  { id: 'merienda', label: 'Merienda' },
  { id: 'cena', label: 'Cena' },
  { id: 'snack', label: 'Snacks' },
];

export const mealLabel = (meal: Meal) => MEALS.find((m) => m.id === meal)!.label;
const mealIndex = (meal: Meal) => MEALS.findIndex((m) => m.id === meal);

/** Clave para agrupar y buscar entradas: sin tildes, mayúsculas ni puntuación final. */
export function entryKey(text: string): string {
  return normalize(text).replace(/[.,;:!]+$/, '').trim();
}

type EntryLike = Pick<MealEntry, 'text' | 'key' | 'date' | 'createdAt'>;

export interface Suggestion {
  text: string;
  key: string;
  count: number;
  lastDate: string;
}

const HALF_LIFE_DAYS = 30;
const words = (query: string) => entryKey(query).split(' ').filter(Boolean);

/**
 * Autocompletado (R7.4): agrupa por clave y puntúa cada uso con un decaimiento de vida media de 30 días,
 * así lo frecuente y reciente aparece primero. Filtra por las palabras escritas, en cualquier orden y sin tildes.
 */
export function suggest(query: string, entries: EntryLike[], today: string, limit = 8): Suggestion[] {
  const terms = words(query);
  const groups = new Map<string, { score: number; count: number; lastDate: string; text: string; createdAt: number }>();
  for (const e of entries) {
    if (!terms.every((t) => e.key.includes(t))) continue;
    const weight = 0.5 ** (Math.max(0, daysBetween(e.date, today)) / HALF_LIFE_DAYS);
    const g = groups.get(e.key);
    if (!g) {
      groups.set(e.key, { score: weight, count: 1, lastDate: e.date, text: e.text, createdAt: e.createdAt });
      continue;
    }
    g.score += weight;
    g.count++;
    if (e.date > g.lastDate) g.lastDate = e.date;
    if (e.createdAt > g.createdAt) Object.assign(g, { text: e.text, createdAt: e.createdAt });
  }
  return [...groups]
    .sort(([, a], [, b]) => b.score - a.score || b.lastDate.localeCompare(a.lastDate))
    .slice(0, limit)
    .map(([key, g]) => ({ key, text: g.text, count: g.count, lastDate: g.lastDate }));
}

export interface SearchHit {
  date: string;
  meal: Meal;
  texts: string[];
}

/** Búsqueda en el historial (R8.2): fechas y comidas donde aparece, la más reciente primero. */
export function searchEntries(query: string, entries: Pick<MealEntry, 'text' | 'key' | 'date' | 'meal'>[]): SearchHit[] {
  const terms = words(query);
  if (!terms.length) return [];
  const hits = new Map<string, SearchHit>();
  for (const e of entries) {
    if (!terms.every((t) => e.key.includes(t))) continue;
    const id = `${e.date}|${e.meal}`;
    const hit = hits.get(id) ?? { date: e.date, meal: e.meal, texts: [] };
    hit.texts.push(e.text);
    hits.set(id, hit);
  }
  return [...hits.values()].sort((a, b) => b.date.localeCompare(a.date) || mealIndex(a.meal) - mealIndex(b.meal));
}

/** Entradas de un día agrupadas por comida, en el orden de MEALS y de carga. */
export function byMeal<T extends Pick<MealEntry, 'meal' | 'order'>>(entries: T[]): Record<Meal, T[]> {
  const groups = Object.fromEntries(MEALS.map((m) => [m.id, [] as T[]])) as Record<Meal, T[]>;
  for (const e of [...entries].sort((a, b) => a.order - b.order)) groups[e.meal].push(e);
  return groups;
}
