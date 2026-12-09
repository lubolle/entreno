import { normalize } from './normalize';

export type Equipment = 'KB' | 'banda' | 'barra' | 'mancuerna';

export type Load =
  | { kind: 'kg'; kg: number[]; equipment?: Equipment }
  | { kind: 'bodyweight' }
  | { kind: 'text'; text: string }
  | { kind: 'none' };

export type ResultStatus = 'pending' | 'done' | 'partial' | 'skipped';

const NUMBER = /\d+(?:[.,]\d+)?/g;
const toNumber = (s: string) => Number(s.replace(',', '.'));

function detectEquipment(n: string): Equipment | undefined {
  if (/\bkb\b|\dkb\b|kettlebell|pesa rusa/.test(n)) return 'KB';
  if (/\bbanda/.test(n)) return 'banda';
  if (/\bbarra/.test(n)) return 'barra';
  if (/\bmancuerna/.test(n)) return 'mancuerna';
  return undefined;
}

/** Interpreta un peso base o una carga usada: "KB 16 kg", "16kb", "KB 16 + 15 kg", "2x16 kg", "Peso corporal" (R2.3). */
export function parseLoad(text: string): Load {
  const n = normalize(text);
  if (!n) return { kind: 'none' };
  if (/peso corporal|^pc$/.test(n)) return { kind: 'bodyweight' };

  const hasUnit = /kg|kb/.test(n);
  const onlyNumbers = /^[\d.,+\s]+$/.test(n);
  const numbers = n.match(NUMBER);
  if (!numbers || !(hasUnit || onlyNumbers)) return { kind: 'text', text: text.trim() };

  const equipment = detectEquipment(n);
  const repeated = n.match(/\b([1-4])\s*x\s*(\d+(?:[.,]\d+)?)/);
  let kg: number[];
  if (repeated) kg = Array(Number(repeated[1])).fill(toNumber(repeated[2]));
  else if (n.includes('+')) kg = numbers.map(toNumber);
  else kg = [toNumber(numbers[0])];

  return equipment ? { kind: 'kg', kg, equipment } : { kind: 'kg', kg };
}

export function formatKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace('.', ',');
}

/** Diferencia con signo: "+0,4", "−1,2", "0". */
export function formatDelta(n: number): string {
  if (n === 0) return '0';
  return `${n > 0 ? '+' : '−'}${formatKg(Math.abs(n))}`;
}

const EQUIPMENT_LABEL: Record<Equipment, string> = { KB: 'KB', banda: 'Banda', barra: 'Barra', mancuerna: 'Mancuerna' };

export function formatLoad(load: Load): string {
  switch (load.kind) {
    case 'kg': {
      const value = `${load.kg.map(formatKg).join(' + ')} kg`;
      return load.equipment ? `${EQUIPMENT_LABEL[load.equipment]} ${value}` : value;
    }
    case 'bodyweight':
      return 'Peso corporal';
    case 'text':
      return load.text;
    case 'none':
      return '';
  }
}

export interface ParsedResult {
  status: ResultStatus;
  asPlanned: boolean;
  load?: Load;
  note?: string;
}

const LEADING_LOAD = /^\s*(\d+(?:[.,]\d+)?(?:\s*\+\s*\d+(?:[.,]\d+)?)*\s*(?:kg|kb)?)\b\s*(.*)$/is;

/** Interpreta un resultado escrito como en la planilla: "ok", "16kb", "16kb solo una kb", "salteado". */
export function parseResult(text: string, baseLoad: Load): ParsedResult {
  const n = normalize(text);
  if (!n) return { status: 'pending', asPlanned: false };

  if (/^ok\b/.test(n)) {
    const note = text.trim().slice(2).replace(/^[\s,.:;-]+/, '').trim();
    return { status: 'done', asPlanned: true, load: baseLoad, ...(note && { note }) };
  }
  if (/^(salteado|salte|no hice|skip)/.test(n)) {
    const note = text.trim().replace(/^\S+\s*/, '').trim();
    return { status: 'skipped', asPlanned: false, ...(note && { note }) };
  }

  const leading = text.match(LEADING_LOAD);
  // Sin unidad solo cuenta como carga si la celda es únicamente el número ("20"), no "3 series bien".
  if (leading && (/kg|kb/i.test(leading[1]) || !leading[2].trim())) {
    const parsed = parseLoad(leading[1]);
    const load: Load =
      parsed.kind === 'kg' && !parsed.equipment && baseLoad.kind === 'kg' && baseLoad.equipment
        ? { ...parsed, equipment: baseLoad.equipment }
        : parsed;
    const note = leading[2].trim();
    return { status: 'done', asPlanned: false, load, ...(note && { note }) };
  }
  return { status: 'done', asPlanned: false, note: text.trim() };
}
