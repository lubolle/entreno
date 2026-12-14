import type { DraftItem } from '../domain/importDay';
import type { Load, ResultStatus } from '../domain/load';

// ---- Plan ----
export interface Exercise {
  id?: number;
  name: string;
  /** Nombre normalizado (R5.1). */
  key: string;
  aliases: string[];
}

export interface PlanItem extends DraftItem {
  uid: string;
  exerciseId: number;
}

export interface Day {
  id?: number;
  month: string;
  name: string;
  order: number;
  items: PlanItem[];
  importedAt: number;
  sourceText: string;
}

// ---- Registro ----
export interface SetDetail {
  kg?: number;
  reps?: number;
  seconds?: number;
  done: boolean;
}

export interface ItemResult {
  itemUid: string;
  exerciseId: number;
  status: ResultStatus;
  asPlanned: boolean;
  load?: Load;
  note?: string;
  sets?: SetDetail[];
}

export interface Session {
  id?: number;
  dayId: number;
  month: string;
  number: number;
  date: string;
  startedAt: number;
  finishedAt?: number;
  notes?: string;
  results: ItemResult[];
  exerciseIds: number[];
}

// ---- Comidas ----
export type Meal = 'desayuno' | 'almuerzo' | 'merienda' | 'cena' | 'snack';

export interface MealEntry {
  id?: number;
  date: string;
  meal: Meal;
  text: string;
  key: string;
  order: number;
  createdAt: number;
  // Reservados para F1 (foto + LLM); sin UI en v1
  photoId?: number;
  estimate?: { kcal?: number; protein?: number; carbs?: number; fat?: number; items?: string[]; model: string; at: number };
  /** Gramos de proteína fijados a mano; ganan sobre la estimación (R13.5). */
  proteinOverride?: number;
}

/** Alimento estándar para estimar la proteína (R13.1). */
export interface Food {
  id?: number;
  name: string;
  /** Otros nombres con los que aparece en las entradas ("huevos revueltos", "pechuga"). */
  aliases: string[];
  /** Unidad habitual: "unidad", "cda", "feta", "porción (150 g)"… */
  unit: string;
  proteinPerUnit: number;
  proteinPer100g?: number;
  /** Vino precargado. */
  builtin?: boolean;
}

export interface FavoriteMeal {
  id?: number;
  name: string;
  meal?: Meal;
  entries: string[];
}

export interface DayNote {
  date: string;
  text: string;
}

export interface Photo {
  id?: number;
  blob: Blob;
  createdAt: number;
}

// ---- Cuerpo y bienestar ----
export interface BodyWeight {
  date: string;
  kg: number;
  /** Opcionales, de la balanza (R9.6). */
  bmi?: number;
  bodyFatPct?: number;
  createdAt: number;
}

export interface DailyCheckin {
  date: string;
  sleep?: 1 | 2 | 3 | 4 | 5;
  energy?: 1 | 2 | 3 | 4 | 5;
  /** undefined = no registrado (≠ 0). */
  proteinPortions?: number;
  note?: string;
  updatedAt: number;
}

export interface Setting {
  key: string;
  value: unknown;
}
