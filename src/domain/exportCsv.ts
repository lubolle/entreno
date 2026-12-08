import type { Day, Session } from '../data/types';
import { serializeCsv } from './csv';
import { normalize } from './normalize';
import { formatResult, gridColumns, resultFor } from './session';

const PLAN_HEADER = ['Bloque', 'Ejercicio', 'Objetivo', 'Peso Base'];

/** Filas de un día con el formato de la planilla, con las columnas Sesión completas (R3.6). */
function dayRows(day: Day, sessions: Session[], columns: number): string[][] {
  const daySessions = sessions.filter((s) => s.dayId === day.id);
  const cols = gridColumns(daySessions, columns);
  return day.items.map((item) => [
    item.block,
    item.name,
    item.objective,
    item.baseLoadText,
    ...cols.map((c) => (c.session ? formatResult(resultFor(c.session, item)) : '')),
  ]);
}

const sessionHeader = (n: number) => Array.from({ length: n }, (_, i) => `Sesión ${i + 1}`);
const columnCount = (day: Day, sessions: Session[], min: number) => gridColumns(sessions.filter((s) => s.dayId === day.id), min).length;

export function dayCsvRows(day: Day, sessions: Session[], minColumns: number): string[][] {
  const n = columnCount(day, sessions, minColumns);
  return [[...PLAN_HEADER, ...sessionHeader(n)], ...dayRows(day, sessions, n)];
}

/** El mes en un solo CSV, con la columna Día adelante. */
export function monthCsvRows(days: Day[], sessions: Session[], minColumns: number): string[][] {
  const n = Math.max(minColumns, ...days.map((d) => columnCount(d, sessions, minColumns)));
  return [['Día', ...PLAN_HEADER, ...sessionHeader(n)], ...days.flatMap((d) => dayRows(d, sessions, n).map((row) => [d.name, ...row]))];
}

/** CSV con BOM para que Excel lo abra en UTF-8. */
export function toCsvFile(rows: string[][]): string {
  return `﻿${serializeCsv(rows, ',')}`;
}

export function csvFileName(month: string, dayName?: string): string {
  const slug = dayName ? `-${normalize(dayName).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}` : '';
  return `rutina-${month}${slug}.csv`;
}
