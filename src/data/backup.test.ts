import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { draftItem } from '../domain/importDay';
import { backupFileName, backupStatus, exportBackup, importBackup, parseBackup } from './backup';
import { db } from './db';
import { saveWeight } from './repo/body';
import { saveImportedDay } from './repo/days';
import { addEntries } from './repo/meals';
import { finishSession, startSession } from './repo/sessions';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

async function seed() {
  const dayId = await saveImportedDay({ month: '2026-12', name: 'Día 1', items: [draftItem('Core', 'Swing', '5x10', 'KB 24 kg')], sourceText: '' });
  await finishSession(await startSession(dayId, '2026-12-01'));
  await saveWeight('2026-12-01', 81.2, { bodyFatPct: 18 });
  await addEntries('2026-12-01', 'desayuno', ['Avena']);
}

describe('respaldo', () => {
  it('exporta todo, se valida y se vuelve a importar igual', async () => {
    await seed();
    const backup = await exportBackup(new Date(2026, 11, 9, 10));
    const text = JSON.stringify(backup);

    await Promise.all(db.tables.map((t) => t.clear()));
    const parsed = parseBackup(text);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.counts).toMatchObject({ days: 1, sessions: 1, exercises: 1, bodyWeights: 1, mealEntries: 1 });

    await importBackup(parsed.backup);
    expect((await db.days.toArray())[0].name).toBe('Día 1');
    expect(await db.bodyWeights.get('2026-12-01')).toMatchObject({ kg: 81.2, bodyFatPct: 18 });
    expect(await db.sessions.count()).toBe(1);
    expect((await db.settings.get('lastBackupAt'))?.value).toBe(backup.exportedAt);
  });

  it('importar reemplaza los datos actuales', async () => {
    await seed();
    const backup = await exportBackup();
    await saveWeight('2026-12-02', 80);
    await importBackup(backup);
    expect(await db.bodyWeights.count()).toBe(1);
  });

  it('rechaza archivos inválidos o de otra versión', () => {
    expect(parseBackup('no es json')).toEqual({ ok: false, error: 'El archivo no es un JSON válido.' });
    expect(parseBackup('{"app":"otra","data":{}}')).toMatchObject({ ok: false, error: 'El archivo no es un respaldo de esta app.' });
    expect(parseBackup('{"app":"rutina-alimento","version":99,"data":{}}')).toMatchObject({ ok: false });
    expect(parseBackup('{"app":"rutina-alimento","version":1,"data":{"days":5}}')).toMatchObject({ ok: false });
    expect(parseBackup('{"app":"rutina-alimento","version":1,"data":{}}')).toMatchObject({ ok: true });
  });

  it('recuerda el respaldo si hay datos y pasaron más de 14 días', async () => {
    expect(await backupStatus('2026-12-09')).toEqual({ due: false });
    await seed();
    expect((await backupStatus('2026-12-09')).due).toBe(true);

    await exportBackup(new Date(2026, 11, 1, 12));
    expect(await backupStatus('2026-12-15')).toMatchObject({ due: false, daysSince: 14 });
    expect(await backupStatus('2026-12-16')).toMatchObject({ due: true, daysSince: 15 });
  });

  it('nombre de archivo con la fecha', () => {
    expect(backupFileName(new Date(2026, 11, 9))).toBe('entreno-respaldo-2026-12-09.json');
  });
});
