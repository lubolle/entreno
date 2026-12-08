import { describe, expect, it } from 'vitest';
import { parsePrescription } from './prescription';
import { formatClock, intervalPlanFor, intervalState } from './timer';

describe('intervalPlanFor', () => {
  it('EMOM 12 → 12 rondas de 60 s sin descanso', () => {
    expect(intervalPlanFor(parsePrescription('', "EMOM 12': min impar 10 swings"))).toEqual({
      kind: 'emom',
      rounds: 12,
      workSec: 60,
      restSec: 0,
    });
  });

  it("4x2' (1' desc) → 4 rondas de 120 s con 60 s de descanso", () => {
    expect(intervalPlanFor(parsePrescription('', "Paddle 4x2' (1' desc)"))).toEqual({
      kind: 'rounds',
      rounds: 4,
      workSec: 120,
      restSec: 60,
    });
  });

  it('series × reps no son intervalos', () => {
    expect(intervalPlanFor(parsePrescription('4x5', ''))).toBeUndefined();
  });
});

describe('intervalState', () => {
  const rounds = { kind: 'rounds' as const, rounds: 4, workSec: 120, restSec: 60 };

  it('alterna trabajo y descanso', () => {
    expect(intervalState(rounds, 0)).toEqual({ round: 1, phase: 'work', remainingSec: 120 });
    expect(intervalState(rounds, 130)).toEqual({ round: 1, phase: 'rest', remainingSec: 50 });
    expect(intervalState(rounds, 180)).toEqual({ round: 2, phase: 'work', remainingSec: 120 });
  });

  it('termina sin descanso después de la última ronda', () => {
    // 3 ciclos completos (540 s) + 120 s de trabajo = 660 s
    expect(intervalState(rounds, 659)).toMatchObject({ round: 4, phase: 'work' });
    expect(intervalState(rounds, 660)).toEqual({ round: 4, phase: 'done', remainingSec: 0 });
  });

  it('EMOM avanza de a un minuto', () => {
    const emom = { kind: 'emom' as const, rounds: 12, workSec: 60, restSec: 0 };
    expect(intervalState(emom, 61)).toMatchObject({ round: 2, phase: 'work' });
    expect(intervalState(emom, 720)).toMatchObject({ phase: 'done' });
  });
});

describe('formatClock', () => {
  it('formatea m:ss redondeando hacia arriba', () => {
    expect(formatClock(83.2)).toBe('1:24');
    expect(formatClock(60)).toBe('1:00');
    expect(formatClock(0.1)).toBe('0:01');
    expect(formatClock(-5)).toBe('0:00');
  });
});
