import { describe, expect, it } from 'vitest';
import { formatPrescription, parsePrescription } from './prescription';

const parse = (objective: string, name = '') => parsePrescription(objective, name);

describe('parsePrescription (Apéndice A)', () => {
  it('KB Clean + Push Press: 4x5 por lado', () => {
    expect(parse('4x5 por lado, explosividad de empuje para el pop-up', 'KB Clean + Push Press unilateral')).toEqual({
      sets: 4,
      reps: 5,
      perSide: true,
      toFailure: false,
    });
  });

  it('Thruster: 4x8 sin confundir "2 KB" del nombre', () => {
    expect(parse('4x8, sentadilla + press, gasto calórico alto', 'Thruster con 2 KB (rack)')).toMatchObject({
      sets: 4,
      reps: 8,
      perSide: false,
    });
  });

  it('Flexión: al fallo se toma del nombre', () => {
    expect(parse('4x6, potencia de pop-up', 'flexión en anillas al fallo')).toMatchObject({
      sets: 4,
      reps: 6,
      toFailure: true,
    });
  });

  it('Face pull: 3x15', () => {
    expect(parse('3x15, salud de manguito para remar')).toMatchObject({ sets: 3, reps: 15 });
  });

  it('Turkish Get-Up: 3x2 por lado', () => {
    expect(parse('3x2 por lado, estabilidad de hombro y tronco')).toMatchObject({ sets: 3, reps: 2, perSide: true });
  });

  it("EMOM 12' en el nombre, sin series", () => {
    const p = parse('Quemar grasa, capacidad metabólica', "EMOM 12': min impar 10 swings, min par 6 burpees");
    expect(p).toEqual({ emomMin: 12, perSide: false, toFailure: false });
  });

  it("Paddle: 4x2' con 1' de descanso", () => {
    expect(parse('Resistencia de remada', "Bloque Paddle Trainer, 4x2' (1' desc)")).toEqual({
      sets: 4,
      minutes: 2,
      restMin: 1,
      perSide: false,
      toFailure: false,
    });
  });
});

describe('parsePrescription (otras variantes)', () => {
  it('rango de reps y signo ×', () => {
    expect(parse('4×8-10')).toMatchObject({ sets: 4, reps: 8, repsMax: 10 });
    expect(parse('3 x 10 a 12')).toMatchObject({ sets: 3, reps: 10, repsMax: 12 });
  });

  it('minutos escritos como min y apóstrofo tipográfico', () => {
    expect(parse('5x3 min')).toMatchObject({ sets: 5, minutes: 3 });
    expect(parse('4x2’ (1’ desc)')).toMatchObject({ sets: 4, minutes: 2, restMin: 1 });
  });

  it('el objetivo tiene prioridad sobre el nombre', () => {
    expect(parse('5x5', 'Sentadilla 3x10')).toMatchObject({ sets: 5, reps: 5 });
  });

  it('texto sin prescripción', () => {
    expect(parse('movilidad libre')).toEqual({ perSide: false, toFailure: false });
  });
});

describe('formatPrescription', () => {
  it('arma los chips', () => {
    expect(formatPrescription(parse('4x5 por lado'))).toEqual(['4 × 5', 'por lado']);
    expect(formatPrescription(parse("4x2' (1' desc)"))).toEqual(["4 × 2'", "desc. 1'"]);
    expect(formatPrescription(parse("EMOM 12'"))).toEqual(["EMOM 12'"]);
    expect(formatPrescription(parse('4x8-10 al fallo'))).toEqual(['4 × 8–10', 'al fallo']);
  });
});
