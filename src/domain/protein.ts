import type { Food, MealEntry } from '../data/types';
import { weekStart } from './dates';
import { normalize } from './normalize';

/** Una parte interpretada de una entrada: "2 huevos revueltos" → 2 × Huevo. */
export interface ProteinPart {
  /** Texto de la parte, normalizado ("2 huevos revueltos", "dulce de leche"). */
  text: string;
  quantity: number;
  /** Gramos indicados ("150 g de pollo"). */
  weightG?: number;
  food?: Pick<Food, 'id' | 'name' | 'unit'>;
  /** Proteína estimada; undefined = "sin dato". */
  grams?: number;
}

export interface ProteinEstimate {
  parts: ProteinPart[];
  /** Suma de las partes con dato (o los gramos fijados a mano). */
  grams: number;
  /** Partes sin dato. */
  unknown: number;
  /** La entrada tiene gramos fijados a mano (R13.5c). */
  manual?: boolean;
}

const NUMBER_WORDS: Record<string, number> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  medio: 0.5, media: 0.5, par: 2,
};
const GRAM_UNITS = new Set(['g', 'gr', 'grs', 'gramo']);
// Unidades que no cambian la cuenta: cada una vale una unidad del alimento.
const UNITS = new Set([
  'cda', 'cdas', 'cucharada', 'cdita', 'cucharadita', 'feta', 'vaso', 'taza', 'scoop', 'rebanada', 'porcion', 'unidad',
  'plato', 'punado', 'lata', 'pote', 'pieza', 'trozo', 'ml', 'cc',
]);
const SEPARATORS = new Set(['+', ',', ';', 'con', 'y', 'mas', '&']);
const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'al', 'a', 'en', 'sin', 'un', 'una', 'unos', 'unas']);

/** Singular simple para comparar: huevos → huevo, panes → pan, nueces → nuez. */
export function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ces')) return `${word.slice(0, -3)}z`;
  if (/[lnrdj]es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Palabras normalizadas, con "+" y "," como separadores propios y "150g" → "150 g". */
export function tokenize(text: string): string[] {
  return normalize(text)
    .replace(/½/g, ' 1/2 ')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/\+/g, ' + ')
    .replace(/[;&]/g, ' ; ')
    .replace(/,(?!\d)/g, ' , ')
    .replace(/[()."'!¡¿?:]/g, ' ')
    .split(' ')
    .filter(Boolean);
}

function parseNumber(token: string): number | undefined {
  if (/^\d+([.,]\d+)?$/.test(token)) return Number(token.replace(',', '.'));
  const frac = /^(\d+)\/(\d+)$/.exec(token);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return NUMBER_WORDS[token];
}

/** Cantidad y gramos en las palabras que preceden al alimento: "2", "media", "150 g de", "un par de". */
function readQuantity(tokens: string[]): { quantity: number; weightG?: number } {
  let quantity: number | undefined;
  for (let i = 0; i < tokens.length; i++) {
    const n = parseNumber(tokens[i]);
    if (n === undefined) continue;
    if (GRAM_UNITS.has(singular(tokens[i + 1] ?? ''))) return { quantity: 1, weightG: n };
    // "un par" → 2, "una cda" → 1: el último número manda.
    quantity = tokens[i] === 'par' ? 2 : n;
  }
  return { quantity: quantity ?? 1 };
}

interface Alias {
  food: Food;
  words: string[];
}

function aliasIndex(foods: Food[]): Alias[] {
  return foods
    .flatMap((food) => [food.name, ...food.aliases].map((a) => ({ food, words: tokenize(a).map(singular) })))
    .filter((a) => a.words.length)
    .sort((a, b) => b.words.length - a.words.length);
}

/** El sinónimo más largo que empieza en `start` (comparando en singular). */
function matchAt(words: string[], start: number, aliases: Alias[]): Alias | undefined {
  return aliases.find((a) => a.words.every((w, j) => words[start + j] === w));
}

const isFiller = (t: string) => STOPWORDS.has(t) || UNITS.has(singular(t)) || GRAM_UNITS.has(singular(t)) || parseNumber(t) !== undefined;

/** Texto de una parte sin dato, sin cantidades ni unidades al principio: "3 cdas de dulce de leche" → "dulce de leche". */
function unknownText(tokens: string[]): string {
  let a = 0;
  let b = tokens.length;
  while (a < b && isFiller(tokens[a])) a++;
  while (b > a && STOPWORDS.has(tokens[b - 1])) b--;
  return tokens.slice(a, b).join(' ');
}

function gramsFor(food: Food, quantity: number, weightG?: number): number | undefined {
  if (weightG !== undefined) return food.proteinPer100g === undefined ? undefined : (weightG / 100) * food.proteinPer100g;
  return quantity * food.proteinPerUnit;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Interpreta una entrada de texto libre (R13.3): busca los alimentos por su sinónimo más largo en todo el texto
 * (así "café con leche" no se parte en "con"), separa el resto en partes por "con", "y", "+", "," y "más",
 * y a cada alimento le asigna la cantidad escrita antes. Lo que no se reconoce queda como "sin dato".
 */
export function estimateText(text: string, foods: Food[]): ProteinEstimate {
  const tokens = tokenize(text);
  const words = tokens.map(singular);
  const aliases = aliasIndex(foods);
  const parts: ProteinPart[] = [];

  let segment: number[] = []; // posiciones del segmento actual sin alimento todavía
  let pending: number[] = []; // palabras entre el último alimento y el próximo
  let matchedInSegment = false;

  const closeSegment = () => {
    if (!matchedInSegment) {
      const text = unknownText(segment.map((i) => tokens[i]));
      if (text) parts.push({ text, quantity: 1 });
    }
    segment = [];
    pending = [];
    matchedInSegment = false;
  };

  for (let i = 0; i < tokens.length; ) {
    const alias = matchAt(words, i, aliases);
    if (alias) {
      const { quantity, weightG } = readQuantity(pending.map((p) => tokens[p]));
      const grams = gramsFor(alias.food, quantity, weightG);
      const partText = [...pending, ...alias.words.map((_, j) => i + j)].map((p) => tokens[p]).join(' ');
      parts.push({
        text: partText,
        quantity,
        ...(weightG !== undefined && { weightG }),
        food: { id: alias.food.id, name: alias.food.name, unit: alias.food.unit },
        ...(grams !== undefined && { grams: round1(grams) }),
      });
      matchedInSegment = true;
      pending = [];
      i += alias.words.length;
      continue;
    }
    if (SEPARATORS.has(tokens[i])) {
      closeSegment();
    } else {
      segment.push(i);
      pending.push(i);
    }
    i++;
  }
  closeSegment();

  const known = parts.filter((p) => p.grams !== undefined);
  return { parts, grams: round1(known.reduce((s, p) => s + p.grams!, 0)), unknown: parts.length - known.length };
}

/** Estimación de una entrada; los gramos fijados a mano ganan sobre el cálculo (R13.5c). */
export function estimateEntry(entry: Pick<MealEntry, 'text' | 'proteinOverride'>, foods: Food[]): ProteinEstimate {
  const estimate = estimateText(entry.text, foods);
  return entry.proteinOverride === undefined ? estimate : { ...estimate, grams: entry.proteinOverride, unknown: 0, manual: true };
}

export interface ProteinTotal {
  grams: number;
  unknown: number;
}

export function totalProtein(entries: Pick<MealEntry, 'text' | 'proteinOverride'>[], foods: Food[]): ProteinTotal {
  return entries.reduce<ProteinTotal>(
    (acc, e) => {
      const est = estimateEntry(e, foods);
      return { grams: round1(acc.grams + est.grams), unknown: acc.unknown + est.unknown };
    },
    { grams: 0, unknown: 0 },
  );
}

/** Gramos por día, solo los días con comidas cargadas (R13.9), ordenados por fecha. */
export function proteinByDay(entries: Pick<MealEntry, 'date' | 'text' | 'proteinOverride'>[], foods: Food[]): { date: string; value: number }[] {
  const byDate = new Map<string, typeof entries>();
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  return [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({ date, value: Math.round(totalProtein(list, foods).grams) }));
}

/** Promedio por semana (lunes a domingo) de los días con dato, para la línea de tendencia. */
export function weeklyAverage(series: { date: string; value: number }[]): { date: string; value: number }[] {
  const weeks = new Map<string, number[]>();
  for (const p of series) weeks.set(weekStart(p.date), [...(weeks.get(weekStart(p.date)) ?? []), p.value]);
  return [...weeks]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({ date, value: Math.round(values.reduce((s, v) => s + v, 0) / values.length) }));
}

/** Objetivo diario en gramos (R13.6): el configurado o 1,6 g por kg del último peso, redondeado a 5 g; 120 g sin peso. */
export function proteinTargetGrams(configured: number | null | undefined, lastWeightKg: number | undefined): number {
  if (configured) return configured;
  return lastWeightKg ? Math.round((lastWeightKg * 1.6) / 5) * 5 : 120;
}

export interface ProteinMonth {
  avg?: number;
  daysLogged: number;
  daysHit: number;
}

/** Promedio del mes y días con el objetivo cumplido (R13.9). */
export function proteinMonth(series: { date: string; value: number }[], month: string, target: number): ProteinMonth {
  const days = series.filter((p) => p.date.startsWith(month));
  return {
    ...(days.length && { avg: Math.round(days.reduce((s, p) => s + p.value, 0) / days.length) }),
    daysLogged: days.length,
    daysHit: days.filter((p) => p.value >= target).length,
  };
}

/** "≈ 22 g". */
export const formatProtein = (grams: number) => `≈ ${Math.round(grams)} g`;
