import { db } from '../db';

export const DEFAULT_SETTINGS = {
  /** Pesas de KB disponibles (R6.3.1). */
  kbSequence: [8, 12, 16, 20, 24, 28, 32],
  /** Columnas mínimas de sesión en la grilla (R3.4.1). */
  sessionColumns: 4,
  /** Descanso entre series; lo reemplaza un descanso indicado en la prescripción (R4.6.1). */
  restBetweenSetsSec: 30,
  /** Descanso entre ejercicios (R4.6.1). */
  restBetweenExercisesSec: 60,
  /** Objetivo diario de porciones de proteína (R12.3). */
  proteinTarget: 4,
  /** Objetivo diario de proteína en gramos (R13.6); null = 1,6 g por kg del último peso. */
  proteinTargetG: null as number | null,
};

export type Settings = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.bulkGet(Object.keys(DEFAULT_SETTINGS));
  const stored = Object.fromEntries(rows.filter((r) => r !== undefined).map((r) => [r.key, r.value]));
  return { ...DEFAULT_SETTINGS, ...stored } as Settings;
}

export async function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value });
}
