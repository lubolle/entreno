import { daysBetween, toISODate } from '../domain/dates';
import { db } from './db';

const APP = 'rutina-alimento';
export const BACKUP_VERSION = 1;
export const BACKUP_REMINDER_DAYS = 14;

/** Tablas incluidas. `photos` queda afuera: está reservada para F1/F3 y guarda Blobs que no van en JSON. */
const TABLES = ['exercises', 'days', 'sessions', 'mealEntries', 'favorites', 'dayNotes', 'bodyWeights', 'checkins', 'settings', 'foods'] as const;
type TableName = (typeof TABLES)[number];

export interface Backup {
  app: typeof APP;
  version: number;
  exportedAt: string;
  data: Record<TableName, unknown[]>;
}

/** Arma el respaldo completo (R10.3) y registra la fecha para el recordatorio (R10.4). */
export async function exportBackup(now = new Date()): Promise<Backup> {
  await db.settings.put({ key: 'lastBackupAt', value: now.toISOString() });
  const entries = await Promise.all(TABLES.map(async (name) => [name, await db.table(name).toArray()] as const));
  return { app: APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data: Object.fromEntries(entries) as Backup['data'] };
}

export type ParsedBackup = { ok: true; backup: Backup; counts: Record<TableName, number> } | { ok: false; error: string };

/** Valida un archivo de respaldo antes de importarlo. */
export function parseBackup(text: string): ParsedBackup {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }
  const b = value as Partial<Backup> | null;
  if (!b || b.app !== APP || typeof b.data !== 'object' || b.data === null) {
    return { ok: false, error: 'El archivo no es un respaldo de esta app.' };
  }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    return { ok: false, error: 'El respaldo es de una versión más nueva de la app: actualizala antes de importarlo.' };
  }
  for (const name of TABLES) {
    const rows = (b.data as Record<string, unknown>)[name];
    if (rows !== undefined && !Array.isArray(rows)) return { ok: false, error: `El respaldo está dañado («${name}»).` };
  }
  const data = Object.fromEntries(TABLES.map((name) => [name, ((b.data as Record<string, unknown[]>)[name] ?? []) as unknown[]])) as Backup['data'];
  const counts = Object.fromEntries(TABLES.map((name) => [name, data[name].length])) as Record<TableName, number>;
  return { ok: true, backup: { ...(b as Backup), data }, counts };
}

/** Reemplaza todos los datos por los del respaldo, en una sola transacción (R10.3). */
export async function importBackup(backup: Backup): Promise<void> {
  const tables = TABLES.map((name) => db.table(name));
  await db.transaction('rw', tables, async () => {
    for (const name of TABLES) {
      const table = db.table(name);
      await table.clear();
      await table.bulkAdd(backup.data[name]);
    }
  });
}

/** Hay que recordar el respaldo si hay datos y nunca se hizo o pasaron más de 14 días (R10.4). */
export async function backupStatus(today = toISODate()): Promise<{ due: boolean; lastBackupAt?: string; daysSince?: number }> {
  const last = (await db.settings.get('lastBackupAt'))?.value as string | undefined;
  const hasData = (await db.sessions.count()) + (await db.bodyWeights.count()) + (await db.mealEntries.count()) + (await db.days.count()) > 0;
  if (!last) return { due: hasData };
  const daysSince = daysBetween(toISODate(new Date(last)), today);
  return { due: hasData && daysSince > BACKUP_REMINDER_DAYS, lastBackupAt: last, daysSince };
}

export function backupFileName(now = new Date()): string {
  return `entreno-respaldo-${toISODate(now)}.json`;
}
