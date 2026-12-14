import Dexie, { type EntityTable } from 'dexie';
import type {
  BodyWeight,
  DailyCheckin,
  Day,
  DayNote,
  Exercise,
  FavoriteMeal,
  Food,
  MealEntry,
  Photo,
  Session,
  Setting,
} from './types';

export const db = new Dexie('rutina-alimento') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>;
  days: EntityTable<Day, 'id'>;
  sessions: EntityTable<Session, 'id'>;
  mealEntries: EntityTable<MealEntry, 'id'>;
  favorites: EntityTable<FavoriteMeal, 'id'>;
  dayNotes: EntityTable<DayNote, 'date'>;
  bodyWeights: EntityTable<BodyWeight, 'date'>;
  checkins: EntityTable<DailyCheckin, 'date'>;
  photos: EntityTable<Photo, 'id'>;
  settings: EntityTable<Setting, 'key'>;
  foods: EntityTable<Food, 'id'>;
};

db.version(1).stores({
  exercises: '++id, &key, *aliases',
  days: '++id, month, [month+name]',
  sessions: '++id, dayId, month, date, finishedAt, *exerciseIds',
  mealEntries: '++id, date, [date+meal], key',
  favorites: '++id, name',
  dayNotes: 'date',
  bodyWeights: 'date',
  checkins: 'date',
  photos: '++id',
  settings: 'key',
});

// v7: alimentos estándar para estimar la proteína (R13.1). No hace falta migrar datos.
db.version(2).stores({
  foods: '++id, name',
});

/** Pide que el navegador no borre los datos por falta de espacio (R10.2). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
