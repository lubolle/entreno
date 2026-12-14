import { normalize } from '../../domain/normalize';
import { db } from '../db';
import { FOOD_SEEDS } from '../foodsSeed';
import type { Food } from '../types';

const SEEDED_KEY = 'foodsSeeded';

/**
 * Carga los alimentos precargados una sola vez (R13.2): si el usuario borra uno, no vuelve.
 * Un respaldo viejo (sin alimentos) borra la marca al importarse, así que se vuelven a cargar.
 */
export async function seedFoods(): Promise<void> {
  await db.transaction('rw', db.foods, db.settings, async () => {
    if (await db.settings.get(SEEDED_KEY)) return;
    if ((await db.foods.count()) === 0) await db.foods.bulkAdd(FOOD_SEEDS.map((f) => ({ ...f })));
    await db.settings.put({ key: SEEDED_KEY, value: true });
  });
}

export async function listFoods(): Promise<Food[]> {
  return db.foods.orderBy('name').toArray();
}

const cleanAliases = (aliases: string[]) => [...new Set(aliases.map(normalize).filter(Boolean))];

export async function saveFood(food: Food): Promise<number> {
  const row = { ...food, name: food.name.trim(), unit: food.unit.trim() || 'unidad', aliases: cleanAliases(food.aliases) };
  return (await db.foods.put(row))!;
}

export async function deleteFood(id: number): Promise<void> {
  await db.foods.delete(id);
}

/** "Es…": la parte sin dato pasa a ser sinónimo del alimento elegido (R13.5a). */
export async function addFoodAlias(id: number, alias: string): Promise<void> {
  const food = await db.foods.get(id);
  if (food) await db.foods.update(id, { aliases: cleanAliases([...food.aliases, alias]) });
}
