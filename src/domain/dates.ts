const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha local 'YYYY-MM-DD' (nunca UTC: un registro a las 00:30 cuenta para ese día). */
export function toISODate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Mes 'YYYY-MM' en hora local. */
export function toMonth(date: Date = new Date()): string {
  return toISODate(date).slice(0, 7);
}

const parseISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Suma días a una fecha 'YYYY-MM-DD' (en hora local, sin problemas de horario de verano). */
export function addDays(iso: string, days: number): string {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Lunes de la semana de la fecha (semanas de lunes a domingo). */
export function weekStart(iso: string): string {
  const day = parseISO(iso).getDay(); // 0 = domingo
  return addDays(iso, -((day + 6) % 7));
}

/** Días entre dos fechas (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);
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

/** "Hoy", "Ayer" o "lun 7 dic". */
export function relativeDayLabel(iso: string, today: string): string {
  const diff = daysBetween(iso, today);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(y, m - 1, d))
    .replace(/\./g, '')
    .replace(',', '');
}

/** "12 nov" */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })
    .format(new Date(y, m - 1, d))
    .replace('.', '');
}
