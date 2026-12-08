import { describe, expect, it } from 'vitest';
import type { Day, ItemResult, PlanItem, Session } from '../data/types';
import { draftItem } from './importDay';
import { reviewDay, reviewText } from './review';
import { toggleOk } from './session';

const KB = [8, 12, 16, 20, 24, 28, 32];
const item = (uid: string, name: string, objective: string, load: string, exerciseId = uid.charCodeAt(0)): PlanItem => ({
  ...draftItem('Fuerza', name, objective, load),
  uid,
  exerciseId,
});

const clean = item('a', 'Clean', '4x5 por lado', 'KB 16 kg');
const thruster = item('b', 'Thruster', '4x8', 'KB 16 + 15 kg');
const pushup = item('c', 'Flexión', '4x6', 'Peso corporal');
const emom = item('d', "EMOM 12'", '', 'KB 16 kg');
const facePull = item('e', 'Face pull', '3x15', 'Banda 10 kg');

const day = (items: PlanItem[]): Day => ({ id: 1, month: '2026-12', name: 'Día 1', order: 0, items, importedAt: 0, sourceText: '' });
const pending = (i: PlanItem): ItemResult => ({ itemUid: i.uid, exerciseId: i.exerciseId, status: 'pending', asPlanned: false });
const ok = (i: PlanItem) => toggleOk(pending(i), i);
const kg = (i: PlanItem, values: number[], extra: Partial<ItemResult> = {}): ItemResult => ({
  ...pending(i),
  status: 'done',
  load: { kind: 'kg', kg: values, equipment: 'KB' },
  ...extra,
});
const skip = (i: PlanItem): ItemResult => ({ ...pending(i), status: 'skipped' });

function sessions(...rows: ItemResult[][]): Session[] {
  return rows.map((results, i) => ({
    id: i + 1,
    dayId: 1,
    month: '2026-12',
    number: i + 1,
    date: `2026-12-0${i + 1}`,
    startedAt: i,
    finishedAt: i + 1,
    results,
    exerciseIds: [],
  }));
}

const review = (items: PlanItem[], s: Session[]) => reviewDay(day(items), s, KB);

describe('reviewDay', () => {
  it('sin datos con menos de 2 registros', () => {
    expect(review([clean], sessions([ok(clean)]))[0]).toMatchObject({ verdict: 'nodata', reason: 'Registrado en 1 sesión' });
    expect(review([clean], [])[0]).toMatchObject({ verdict: 'nodata', reason: 'Sin registros todavía' });
  });

  it('listo para progresar: 2 últimas en OK → siguiente KB o +1 rep', () => {
    const [r] = review([clean], sessions([kg(clean, [12])], [ok(clean)], [ok(clean)]));
    expect(r).toMatchObject({ verdict: 'progress', reason: 'S2 y S3 completos con 16 kg', suggestion: 'Probá 20 kg o 4×6' });
  });

  it('con carga mayor a la base también progresa, desde la carga usada', () => {
    const [r] = review([clean], sessions([kg(clean, [20])], [kg(clean, [20])]));
    expect(r).toMatchObject({ verdict: 'progress', suggestion: 'Probá 24 kg o 4×6' });
  });

  it('2 KB desiguales: primero igualarlas; iguales: subir una', () => {
    expect(review([thruster], sessions([ok(thruster)], [ok(thruster)]))[0].suggestion).toBe('Igualá las pesas: 16 + 16 kg');
    expect(review([thruster], sessions([kg(thruster, [16, 16])], [kg(thruster, [16, 16])]))[0].suggestion).toBe(
      'Probá 20 + 16 kg o 4×9',
    );
  });

  it('peso corporal, intervalos y banda', () => {
    const s = sessions([ok(pushup), ok(emom), ok(facePull)], [ok(pushup), ok(emom), ok(facePull)]);
    expect(review([pushup, emom, facePull], s).map((r) => r.suggestion)).toEqual([
      '+1 rep por serie o agregar lastre',
      '+1 ronda o +1 rep por minuto',
      '3×16 o subí la carga',
    ]);
  });

  it('en la pesa más pesada sugiere más reps', () => {
    const heavy = item('h', 'Swing', '5x10', 'KB 32 kg');
    expect(review([heavy], sessions([ok(heavy)], [ok(heavy)]))[0].suggestion).toBe('5×11 o subí la carga');
  });

  it('consolidar: parcial o debajo de la base en las últimas', () => {
    const [r] = review([clean], sessions([ok(clean)], [kg(clean, [12])], [{ ...ok(clean), status: 'partial' }]));
    expect(r.verdict).toBe('consolidate');
    expect(r.reason).toBe('S2: 12 kg · S3: parcial · ok');
  });

  it('revisar: salteado en la mitad o más, o siempre debajo de la base', () => {
    expect(review([clean], sessions([skip(clean)], [ok(clean)]))[0]).toMatchObject({
      verdict: 'check',
      reason: 'Salteado en 1 de 2 sesiones',
    });
    expect(review([clean], sessions([kg(clean, [12])], [kg(clean, [12])], [kg(clean, [8])]))[0]).toMatchObject({
      verdict: 'check',
      reason: 'Carga menor a la base (16 kg) en todas las sesiones',
    });
  });

  it('ignora sesiones en curso y de otros días', () => {
    const s = sessions([ok(clean)], [ok(clean)]);
    s[1].finishedAt = undefined;
    s.push({ ...s[0], id: 9, dayId: 2 });
    expect(review([clean], s)[0].verdict).toBe('nodata');
  });
});

describe('reviewText', () => {
  it('arma el texto agrupado por veredicto', () => {
    const d = day([clean, pushup]);
    const text = reviewText('2026-12', [{ day: d, reviews: reviewDay(d, sessions([ok(clean)], [ok(clean)]), KB) }]);
    expect(text).toBe(
      [
        'Revisión — Diciembre 2026',
        '',
        'Día 1',
        '🟢 Listo para progresar',
        '- Clean: S1 y S2 completos con 16 kg → Probá 20 kg o 4×6',
        '⚪ Sin datos',
        '- Flexión: Sin registros todavía',
      ].join('\n'),
    );
  });
});
