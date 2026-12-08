/** Id corto y único. No usa crypto.randomUUID porque no existe fuera de HTTPS (p. ej. probando por IP local). */
export function newUid(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Al reemplazar un día (R1.9) cada ítem nuevo reutiliza el `uid` del ítem anterior con el mismo ejercicio,
 * así las sesiones ya registradas siguen vinculadas. Cada uid viejo se usa una sola vez.
 */
export function assignUids<T extends { exerciseId: number }>(
  items: T[],
  previous: { uid: string; exerciseId: number }[],
): (T & { uid: string })[] {
  const available = [...previous];
  return items.map((item) => {
    const index = available.findIndex((p) => p.exerciseId === item.exerciseId);
    const uid = index >= 0 ? available.splice(index, 1)[0].uid : newUid();
    return { ...item, uid };
  });
}

/** Primer "Día N" libre. */
export function nextDayName(names: string[]): string {
  const taken = new Set(names.map((n) => n.trim().toLowerCase()));
  let n = 1;
  while (taken.has(`día ${n}`) || taken.has(`dia ${n}`)) n++;
  return `Día ${n}`;
}

/** Agrupa ítems consecutivos del mismo bloque, respetando el orden del CSV. */
export function groupByBlock<T extends { block: string }>(items: T[]): { block: string; items: T[] }[] {
  const groups: { block: string; items: T[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.block === item.block) last.items.push(item);
    else groups.push({ block: item.block, items: [item] });
  }
  return groups;
}

/** Bloques distintos en orden de aparición. */
export function blocksOf(items: { block: string }[]): string[] {
  return [...new Set(items.map((i) => i.block))];
}
