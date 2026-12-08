import { describe, expect, it } from 'vitest';
import sample from '../test/fixtures/dia-ejemplo.tsv?raw';
import { importDay } from './importDay';

function ok(text: string) {
  const result = importDay(text);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe('importDay con el ejemplo real (Apéndice A)', () => {
  const { items, warnings, delimiter } = ok(sample);

  it('lee los 7 ítems con su bloque, sin advertencias', () => {
    expect(delimiter).toBe('\t');
    expect(warnings).toEqual([]);
    expect(items.map((i) => [i.block, i.name])).toEqual([
      ['Potencia', 'KB Clean + Push Press unilateral'],
      ['Fuerza', 'Thruster con 2 KB (rack)'],
      ['Fuerza', 'flexión en anillas al fallo'],
      ['Hombro', 'Face pull con banda + rotación externa'],
      ['Core', 'Turkish Get-Up'],
      ['Metcon', "EMOM 12': min impar 10 swings, min par 6 burpees"],
      ['Paddle', "Bloque Paddle Trainer, 4x2' (1' desc)"],
    ]);
  });

  it('conserva los textos originales e interpreta prescripción y carga', () => {
    const thruster = items[1];
    expect(thruster.objective).toBe('4x8, sentadilla + press, gasto calórico alto');
    expect(thruster.baseLoadText).toBe('KB 16 + 15 kg');
    expect(thruster.prescription).toMatchObject({ sets: 4, reps: 8 });
    expect(thruster.baseLoad).toEqual({ kind: 'kg', kg: [16, 15], equipment: 'KB' });

    const paddle = items[6];
    expect(paddle.prescription).toMatchObject({ sets: 4, minutes: 2, restMin: 1 });
    expect(paddle.baseLoad).toEqual({ kind: 'text', text: 'Resistencia media' });
  });
});

describe('importDay: tolerancia de formato', () => {
  it('encabezados sin tildes ni mayúsculas y separador ;', () => {
    const { items } = ok('BLOQUE;ejercicio;OBJETIVO;peso base;sesion 1;Sesion 2\nFuerza;Sentadilla;5x5;KB 24 kg;;');
    expect(items[0]).toMatchObject({ block: 'Fuerza', name: 'Sentadilla', baseLoadText: 'KB 24 kg' });
  });

  it('hereda el bloque de la fila anterior y usa "General" al principio', () => {
    const { items } = ok('Bloque,Ejercicio\n,Movilidad\nFuerza,Sentadilla\n,Peso muerto');
    expect(items.map((i) => i.block)).toEqual(['General', 'Fuerza', 'Fuerza']);
  });

  it('solo la columna Ejercicio es obligatoria', () => {
    const { items } = ok('Ejercicio\nSwing');
    expect(items[0]).toMatchObject({ block: 'General', name: 'Swing', objective: '', baseLoad: { kind: 'none' } });
  });

  it('avisa si las columnas Sesión traen datos (como la planilla original)', () => {
    const { warnings, items } = ok('Bloque\tEjercicio\tSesión 1\nCore\tTurkish Get-Up\t12kb');
    expect(items).toHaveLength(1);
    expect(warnings).toEqual(['Las columnas «Sesión» traían datos: se ignoraron, el registro se hace en la app.']);
  });

  it('avisa columnas desconocidas y filas sin ejercicio', () => {
    const { warnings, items } = ok('Ejercicio,Notas,Bloque\nSwing,x,Metcon\n,algo,Core\n,,');
    expect(items).toHaveLength(1);
    expect(warnings).toEqual(['Se ignoró la columna «Notas».', 'Fila 2: no tiene ejercicio, se descartó.']);
  });
});

describe('importDay: errores', () => {
  it('texto vacío', () => {
    expect(importDay('  \n ')).toMatchObject({ ok: false });
  });

  it('sin columna Ejercicio muestra el formato esperado', () => {
    const result = importDay('Bloque,Objetivo\nFuerza,5x5');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('Bloque, Ejercicio, Objetivo, Peso Base');
  });

  it('solo encabezado', () => {
    expect(importDay('Bloque,Ejercicio')).toEqual({ ok: false, error: 'No encontré ningún ejercicio en el CSV.' });
  });
});
