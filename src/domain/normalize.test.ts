import { describe, expect, it } from 'vitest';
import { normalize } from './normalize';

describe('normalize', () => {
  it('quita tildes y pasa a minúsculas', () => {
    expect(normalize('Sesión 1')).toBe('sesion 1');
    expect(normalize('FLEXIÓN en Anillas')).toBe('flexion en anillas');
  });

  it('colapsa y recorta espacios', () => {
    expect(normalize('  Turkish   Get-Up\t')).toBe('turkish get-up');
  });

  it('convierte la ñ en n', () => {
    expect(normalize('Año')).toBe('ano');
  });
});
