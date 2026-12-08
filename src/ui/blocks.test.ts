import { describe, expect, it } from 'vitest';
import { blockStyle } from './blocks';

describe('blockStyle', () => {
  it('asigna color e ícono fijos a los bloques conocidos', () => {
    expect(blockStyle('Potencia')).toEqual({ color: 'violet', icon: 'bolt' });
    expect(blockStyle('Fuerza')).toEqual({ color: 'red', icon: 'dumbbell' });
    expect(blockStyle('Hombro')).toEqual({ color: 'orange', icon: 'rotate' });
    expect(blockStyle('Core')).toEqual({ color: 'yellow', icon: 'target' });
    expect(blockStyle('Metcon')).toEqual({ color: 'green', icon: 'timer' });
    expect(blockStyle('Paddle')).toEqual({ color: 'blue', icon: 'wave' });
  });

  it('reconoce el bloque sin importar mayúsculas, tildes ni palabras extra', () => {
    expect(blockStyle('FUERZA tren superior')).toEqual(blockStyle('Fuerza'));
    expect(blockStyle('  metcon  ')).toEqual(blockStyle('Metcon'));
  });

  it('no confunde palabras que solo contienen el nombre', () => {
    expect(blockStyle('Hardcore').icon).toBe('dot');
  });

  it('da un estilo estable a los bloques desconocidos', () => {
    const a = blockStyle('Movilidad');
    expect(a.icon).toBe('dot');
    expect(blockStyle('movilidad')).toEqual(a);
    expect(blockStyle('Movilidad')).toEqual(a);
  });
});
