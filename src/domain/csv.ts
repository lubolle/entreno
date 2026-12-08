export type Delimiter = '\t' | ';' | ',';

const CANDIDATES: Delimiter[] = ['\t', ';', ','];

/** Parser CSV con comillas ("…", "" escapadas y saltos de línea adentro), BOM y CRLF. Omite líneas vacías. */
export function parseCsv(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');

  const endRow = () => {
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
    field = '';
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      endRow();
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) endRow();
  return rows;
}

/**
 * Elige el separador cuyo encabezado tiene más de una columna y cuyas filas encajan mejor en ese ancho
 * (se permiten columnas finales faltantes). Desempate: tab, `;`, `,` — tab es lo que sale al copiar de Sheets.
 */
export function detectDelimiter(text: string): Delimiter {
  const sample = text
    .replace(/^﻿/, '')
    .split(/\r\n|\n|\r/)
    .filter((line) => line.trim() !== '')
    .slice(0, 6)
    .join('\n');

  let best: Delimiter = ',';
  let bestScore = 0;
  for (const delimiter of CANDIDATES) {
    const [header, ...rows] = parseCsv(sample, delimiter);
    if (!header || header.length < 2) continue;
    const fitting = rows.filter((r) => r.length >= 2 && r.length <= header.length).length;
    const score = 1 + fitting;
    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }
  return best;
}

export function serializeCsv(rows: string[][], delimiter: Delimiter = ','): string {
  const escape = (value: string) =>
    /["\r\n]/.test(value) || value.includes(delimiter) || value !== value.trim()
      ? `"${value.replace(/"/g, '""')}"`
      : value;
  return rows.map((r) => r.map(escape).join(delimiter)).join('\n');
}

/** Decodifica un archivo como UTF-8 y, si aparecen caracteres inválidos, como Windows-1252 (Excel en español). */
export function decodeCsvBytes(bytes: Uint8Array): string {
  const utf8 = new TextDecoder('utf-8').decode(bytes);
  if (!utf8.includes('�')) return utf8;
  return new TextDecoder('windows-1252').decode(bytes);
}
