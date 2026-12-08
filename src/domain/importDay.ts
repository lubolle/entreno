import { detectDelimiter, parseCsv, type Delimiter } from './csv';
import { parseLoad, type Load } from './load';
import { normalize } from './normalize';
import { parsePrescription, type Prescription } from './prescription';

export interface DraftItem {
  block: string;
  name: string;
  objective: string;
  baseLoadText: string;
  prescription: Prescription;
  baseLoad: Load;
}

export type ImportResult =
  | { ok: true; items: DraftItem[]; warnings: string[]; delimiter: Delimiter }
  | { ok: false; error: string };

type Field = 'block' | 'name' | 'objective' | 'load';

const HEADERS: Record<string, Field> = {
  bloque: 'block',
  ejercicio: 'name',
  objetivo: 'objective',
  'peso base': 'load',
  pesobase: 'load',
  peso: 'load',
  carga: 'load',
};

export const EXPECTED_FORMAT = 'Bloque, Ejercicio, Objetivo, Peso Base';
const DEFAULT_BLOCK = 'General';

/** Arma un ítem con su interpretación; se usa al importar y al editar ítems a mano. */
export function draftItem(block: string, name: string, objective: string, baseLoadText: string): DraftItem {
  return {
    block: block.trim() || DEFAULT_BLOCK,
    name: name.trim(),
    objective: objective.trim(),
    baseLoadText: baseLoadText.trim(),
    prescription: parsePrescription(objective, name),
    baseLoad: parseLoad(baseLoadText),
  };
}

/** Convierte el CSV de un día en ítems (R1.2–R1.6, R1.10). */
export function importDay(text: string): ImportResult {
  if (!text.trim()) return { ok: false, error: 'Pegá el contenido del CSV o subí un archivo.' };

  const delimiter = detectDelimiter(text);
  const [header = [], ...rows] = parseCsv(text, delimiter);

  const columns = new Map<Field, number>();
  const sessionColumns: number[] = [];
  const warnings: string[] = [];
  header.forEach((cell, index) => {
    const key = normalize(cell);
    if (!key) return;
    const field = HEADERS[key];
    if (field && !columns.has(field)) columns.set(field, index);
    else if (/^sesion\s*\d+$/.test(key)) sessionColumns.push(index);
    else warnings.push(`Se ignoró la columna «${cell.trim()}».`);
  });

  const nameCol = columns.get('name');
  if (nameCol === undefined) {
    return {
      ok: false,
      error: `No encontré la columna «Ejercicio». La primera fila tiene que ser el encabezado, por ejemplo: ${EXPECTED_FORMAT}.`,
    };
  }

  const cell = (row: string[], field: Field) => {
    const index = columns.get(field);
    return index === undefined ? '' : (row[index] ?? '').trim();
  };

  const items: DraftItem[] = [];
  let lastBlock = DEFAULT_BLOCK;
  let sessionData = false;
  rows.forEach((row, i) => {
    if (row.every((c) => !c.trim())) return;
    if (sessionColumns.some((index) => row[index]?.trim())) sessionData = true;

    const name = cell(row, 'name');
    if (!name) {
      warnings.push(`Fila ${i + 1}: no tiene ejercicio, se descartó.`);
      return;
    }
    lastBlock = cell(row, 'block') || lastBlock;
    items.push(draftItem(lastBlock, name, cell(row, 'objective'), cell(row, 'load')));
  });

  if (sessionData) warnings.push('Las columnas «Sesión» traían datos: se ignoraron, el registro se hace en la app.');
  if (!items.length) return { ok: false, error: 'No encontré ningún ejercicio en el CSV.' };
  return { ok: true, items, warnings, delimiter };
}
