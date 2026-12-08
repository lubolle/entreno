import { db } from '../db';

export const DEFAULT_SETTINGS = {
  /** Pesas de KB disponibles (R6.3.1). */
  kbSequence: [8, 12, 16, 20, 24, 28, 32],
  /** Columnas mínimas de sesión en la grilla (R3.4.1). */
  sessionColumns: 4,
  /** Descanso por defecto si la prescripción no lo indica (R4.6). */
  defaultRestSec: 90,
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
