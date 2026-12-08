import { describe, expect, it } from 'vitest';
import sample from '../test/fixtures/dia-ejemplo.tsv?raw';
import type { Day, Session } from '../data/types';
import { parseCsv } from './csv';
import { csvFileName, dayCsvRows, monthCsvRows, toCsvFile } from './exportCsv';
import { importDay } from './importDay';
import { toggleOk } from './session';

const imported = importDay(sample);
if (!imported.ok) throw new Error(imported.error);
const items = imported.items.map((item, i) => ({ ...item, uid: `u${i}`, exerciseId: i + 1 }));
const day: Day = { id: 1, month: '2026-12', name: 'Día 1', order: 0, items, importedAt: 0, sourceText: '' };
const pending = (i: (typeof items)[number]) => ({ itemUid: i.uid, exerciseId: i.exerciseId, status: 'pending' as const, asPlanned: false });

const s1: Session = {
  id: 1,
  dayId: 1,
  month: '2026-12',
  number: 1,
  date: '2026-12-01',
  startedAt: 0,
  finishedAt: 1,
  results: [
    toggleOk(pending(items[0]), items[0]),
    { ...pending(items[1]), status: 'done', load: { kind: 'kg', kg: [16], equipment: 'KB' }, note: 'solo una kb' },
    { ...pending(items[4]), status: 'done', load: { kind: 'kg', kg: [12], equipment: 'KB' } },
    { ...pending(items[6]), status: 'skipped' },
  ],
  exerciseIds: [],
};

describe('dayCsvRows', () => {
  const rows = dayCsvRows(day, [s1], 4);

  it('usa el formato de la planilla con las columnas Sesión completas', () => {
    expect(rows[0]).toEqual(['Bloque', 'Ejercicio', 'Objetivo', 'Peso Base', 'Sesión 1', 'Sesión 2', 'Sesión 3', 'Sesión 4']);
    expect(rows[1].slice(4)).toEqual(['ok', '', '', '']);
    expect(rows[2][4]).toBe('16 kg · solo una kb');
    expect(rows[3][4]).toBe('');
    expect(rows[5][4]).toBe('12 kg');
    expect(rows[7][4]).toBe('salteado');
  });

  it('vuelve a importarse como el mismo plan', () => {
    const again = importDay(toCsvFile(rows));
    expect(again.ok && again.items.map((i) => i.name)).toEqual(items.map((i) => i.name));
    expect(again.ok && again.warnings).toEqual(['Las columnas «Sesión» traían datos: se ignoraron, el registro se hace en la app.']);
  });
});

describe('monthCsvRows', () => {
  it('agrega la columna Día y alinea las columnas de sesión', () => {
    const day2: Day = { ...day, id: 2, name: 'Día 2', items: items.slice(0, 1) };
    const rows = monthCsvRows([day, day2], [s1], 4);
    expect(rows[0].slice(0, 2)).toEqual(['Día', 'Bloque']);
    expect(rows).toHaveLength(1 + 7 + 1);
    expect(rows.every((r) => r.length === 9)).toBe(true);
    expect(rows[8][0]).toBe('Día 2');
  });
});

describe('archivo', () => {
  it('BOM, comillas cuando hace falta y nombre de archivo', () => {
    const file = toCsvFile([['a', 'b, c']]);
    expect(file.startsWith('﻿')).toBe(true);
    expect(parseCsv(file, ',')).toEqual([['a', 'b, c']]);
    expect(csvFileName('2026-12', 'Día 1 — Potencia')).toBe('rutina-2026-12-dia-1-potencia.csv');
    expect(csvFileName('2026-12')).toBe('rutina-2026-12.csv');
  });
});
