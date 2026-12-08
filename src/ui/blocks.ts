import { normalize } from '../domain/normalize';

export type BlockColor = 'violet' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'teal' | 'pink';
export type BlockIcon = 'bolt' | 'dumbbell' | 'rotate' | 'target' | 'timer' | 'wave' | 'dot';

export interface BlockStyle {
  color: BlockColor;
  icon: BlockIcon;
}

// Bloques conocidos con color fijo (02-diseno.md §5, Sistema visual).
const KNOWN: Record<string, BlockStyle> = {
  potencia: { color: 'violet', icon: 'bolt' },
  fuerza: { color: 'red', icon: 'dumbbell' },
  hombro: { color: 'orange', icon: 'rotate' },
  core: { color: 'yellow', icon: 'target' },
  metcon: { color: 'green', icon: 'timer' },
  paddle: { color: 'blue', icon: 'wave' },
};

const PALETTE: BlockColor[] = ['teal', 'pink', 'violet', 'red', 'orange', 'yellow', 'green', 'blue'];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** Estilo estable de un bloque: fijo si se lo reconoce ("Fuerza A" → fuerza), si no, por hash del nombre. */
export function blockStyle(name: string): BlockStyle {
  const words = normalize(name).split(/[^a-z0-9]+/);
  for (const [known, style] of Object.entries(KNOWN)) {
    if (words.includes(known)) return style;
  }
  return { color: PALETTE[hash(normalize(name)) % PALETTE.length], icon: 'dot' };
}
