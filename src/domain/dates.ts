const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha local 'YYYY-MM-DD' (nunca UTC: un registro a las 00:30 cuenta para ese día). */
export function toISODate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Mes 'YYYY-MM' en hora local. */
export function toMonth(date: Date = new Date()): string {
  return toISODate(date).slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  return toMonth(new Date(y, m - 1 + delta, 1));
}

export function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** "Diciembre 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const name = new Intl.DateTimeFormat('es-AR', { month: 'long' }).format(new Date(y, m - 1, 1));
  return `${name[0].toUpperCase()}${name.slice(1)} ${y}`;
}

/** "18:05" */
export function timeOfDay(ms: number): string {
  return new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(ms);
}

/** "12 nov" */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })
    .format(new Date(y, m - 1, d))
    .replace('.', '');
}
