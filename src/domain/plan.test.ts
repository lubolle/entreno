import { describe, expect, it } from 'vitest';
import { assignUids, blocksOf, groupByBlock, newUid, nextDayName } from './plan';

describe('assignUids', () => {
  it('reutiliza el uid del mismo ejercicio y crea nuevos para el resto', () => {
    const previous = [
      { uid: 'a', exerciseId: 1 },
      { uid: 'b', exerciseId: 2 },
    ];
    const result = assignUids([{ exerciseId: 2 }, { exerciseId: 3 }, { exerciseId: 1 }], previous);
    expect(result[0].uid).toBe('b');
    expect(result[1].uid).not.toMatch(/^[ab]$/);
    expect(result[2].uid).toBe('a');
  });

  it('no repite un uid si el ejercicio aparece dos veces', () => {
    const result = assignUids([{ exerciseId: 1 }, { exerciseId: 1 }], [{ uid: 'a', exerciseId: 1 }]);
    expect(result[0].uid).toBe('a');
    expect(result[1].uid).not.toBe('a');
  });
});

describe('newUid', () => {
  it('genera ids distintos', () => {
    expect(new Set(Array.from({ length: 100 }, newUid)).size).toBe(100);
  });
});

describe('nextDayName', () => {
  it('busca el primer Día N libre', () => {
    expect(nextDayName([])).toBe('Día 1');
    expect(nextDayName(['Día 1', 'dia 2', 'Piernas'])).toBe('Día 3');
    expect(nextDayName(['Día 2'])).toBe('Día 1');
  });
});

describe('groupByBlock y blocksOf', () => {
  const items = [{ block: 'Fuerza' }, { block: 'Fuerza' }, { block: 'Core' }, { block: 'Fuerza' }];

  it('agrupa consecutivos', () => {
    expect(groupByBlock(items).map((g) => [g.block, g.items.length])).toEqual([
      ['Fuerza', 2],
      ['Core', 1],
      ['Fuerza', 1],
    ]);
  });

  it('lista bloques únicos en orden', () => {
    expect(blocksOf(items)).toEqual(['Fuerza', 'Core']);
  });
});
